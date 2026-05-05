from fastapi import APIRouter, Request, HTTPException
import stripe
from sqlalchemy.orm import Session
import traceback

from app.core.config import settings
from app.db.session import SessionLocal
from app.models.user import User
from app.services.notification_service import create_notification

stripe.api_key = settings.STRIPE_SECRET_KEY

router = APIRouter()


# ==================================================
# ✅ COMMON UPDATE FUNCTION (SAFE FIX)
# ==================================================
def activate_pro_plan(db: Session, user: User, customer_id: str = None):
    try:
        print(f"🔄 Activating PRO for {user.email}")

        if user.plan == "pro" and user.subscription_status == "active":
            print("⚠️ Already PRO, skipping")
            return

        user.plan = "pro"
        user.subscription_status = "active"

        # ✅ SAFE: only update if column exists
        if hasattr(user, "is_subscribed"):
            user.is_subscribed = True

        if customer_id:
            user.stripe_customer_id = customer_id

        db.commit()
        db.refresh(user)
        create_notification(
            db,
            user.id,
            "Subscription upgraded",
            "Your subscription is now active on Pro.",
            "billing",
        )
        db.commit()

        print("✅ USER UPDATED TO PRO")

    except Exception as e:
        db.rollback()
        print("🔥 UPDATE ERROR:", str(e))
        traceback.print_exc()
        raise


# ==================================================
# ✅ WEBHOOK
# ==================================================
@router.post("/webhook")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")

    try:
        event = stripe.Webhook.construct_event(
            payload, sig_header, settings.STRIPE_WEBHOOK_SECRET
        )
    except Exception as e:
        print("❌ Webhook signature error:", e)
        raise HTTPException(status_code=400, detail="Webhook error")

    print("📩 EVENT:", event["type"])

    db: Session = SessionLocal()

    try:
        # ==================================================
        # ✅ CHECKOUT COMPLETED
        # ==================================================
        if event["type"] == "checkout.session.completed":
            session = event["data"]["object"]

            metadata = session.get("metadata") or {}
            user_id = metadata.get("user_id")
            customer_id = session.get("customer")

            print("USER_ID:", user_id)
            print("CUSTOMER_ID:", customer_id)

            user = None

            # 🔹 Try user_id
            if user_id:
                try:
                    user = db.query(User).filter(User.id == int(user_id)).first()
                except Exception:
                    print("❌ Invalid user_id")

            # 🔹 Fallback customer_id
            if not user and customer_id:
                user = db.query(User).filter(
                    User.stripe_customer_id == customer_id
                ).first()

            if user:
                activate_pro_plan(db, user, customer_id)
            else:
                print("❌ USER NOT FOUND (checkout)")
                return {"status": "user_not_found"}

        # ==================================================
        # ✅ INVOICE PAYMENT SUCCESS (🔥 MOST IMPORTANT)
        # ==================================================
        elif event["type"] == "invoice.payment_succeeded":
            invoice = event["data"]["object"]
            customer_id = invoice.get("customer")

            print("💰 PAYMENT SUCCESS:", customer_id)

            if not customer_id:
                return {"status": "ignored"}

            user = db.query(User).filter(
                User.stripe_customer_id == customer_id
            ).first()

            # 🔥 fallback logic
            if not user:
                print("⚠️ USER NOT FOUND → retry fallback")

                try:
                    customer = stripe.Customer.retrieve(customer_id)
                    email = customer.get("email")

                    if email:
                        user = db.query(User).filter(User.email == email).first()

                        if user:
                            print("✅ Found user via email fallback")
                            user.stripe_customer_id = customer_id
                            db.commit()
                except Exception as e:
                    print("⚠️ Stripe fallback failed:", e)

            if user:
                activate_pro_plan(db, user, customer_id)
            else:
                print("❌ USER NOT FOUND (invoice)")
                return {"status": "user_not_found"}

        # ==================================================
        # ✅ CANCEL SUBSCRIPTION
        # ==================================================
        elif event["type"] == "customer.subscription.deleted":
            sub = event["data"]["object"]
            customer_id = sub.get("customer")

            print("🔻 Cancel:", customer_id)

            if customer_id:
                user = db.query(User).filter(
                    User.stripe_customer_id == customer_id
                ).first()

                if user:
                    user.plan = "free"
                    user.subscription_status = "cancelled"

                    if hasattr(user, "is_subscribed"):
                        user.is_subscribed = False

                    db.commit()
                    print("✅ USER DOWNGRADED")

        else:
            print("ℹ️ Ignored:", event["type"])

    except Exception as e:
        print("🔥 WEBHOOK ERROR:", str(e))
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Webhook failed")

    finally:
        db.close()

    return {"status": "success"}