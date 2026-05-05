from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.deps import get_db
from app.api.deps import get_current_user
from app.models.user import User

from app.services.stripe_service import (
    create_customer,
    create_checkout_session,
    get_subscription,
    cancel_subscription
)
from app.services.notification_service import create_notification

router = APIRouter(prefix="/subscriptions", tags=["Subscriptions"])


# --------------------------------------------------
# ✅ CREATE CHECKOUT SESSION
# --------------------------------------------------
@router.post("/create-checkout")
def create_checkout(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    try:
        print("🚀 Creating checkout for user:", user.id)

        # 🔹 Ensure user email exists
        if not user.email:
            raise HTTPException(status_code=400, detail="User email missing")

        # --------------------------------------------------
        # 👤 CREATE / GET STRIPE CUSTOMER
        # --------------------------------------------------
        if not user.stripe_customer_id:
            print("👤 Creating new Stripe customer...")

            customer_id = create_customer(user.email)

            if not customer_id:
                raise HTTPException(status_code=500, detail="Failed to create Stripe customer")

            user.stripe_customer_id = customer_id
            db.commit()
            db.refresh(user)

            print("✅ Customer created:", customer_id)

        else:
            customer_id = user.stripe_customer_id
            print("👤 Using existing customer:", customer_id)

        # --------------------------------------------------
        # 💳 CREATE CHECKOUT SESSION
        # --------------------------------------------------
        session = create_checkout_session(customer_id, user.id)

        if not session or "checkout_url" not in session:
            raise HTTPException(status_code=500, detail="Checkout session failed")

        print("✅ Checkout session created")
    
        return session

    except HTTPException:
        raise

    except Exception as e:
        print("❌ CHECKOUT ERROR:", str(e))
        raise HTTPException(status_code=500, detail="Internal server error")


# --------------------------------------------------
# ✅ GET MY SUBSCRIPTION (FRONTEND USE)
# --------------------------------------------------
@router.get("/me")
def get_my_subscription(user: User = Depends(get_current_user)):
    try:
        return {
            # ✅ use DB plan directly (IMPORTANT FIX)
            "plan": user.plan or "free",

            # keep status as-is
            "status": user.subscription_status or "inactive"
        }
    except Exception as e:
        print("❌ /me error:", str(e))
        raise HTTPException(status_code=500, detail="Failed to fetch subscription")


# --------------------------------------------------
# ✅ GET STRIPE DETAILS
# --------------------------------------------------
@router.get("/details")
def get_subscription_details(user: User = Depends(get_current_user)):
    try:
        if not user.stripe_customer_id:
            return {
                "plan": "free",
                "status": "inactive"
            }

        sub = get_subscription(user.stripe_customer_id)

        if not sub:
            return {
                "plan": "free",
                "status": "inactive"
            }

        return sub

    except Exception as e:
        print("❌ DETAILS ERROR:", str(e))
        raise HTTPException(status_code=500, detail="Failed to fetch details")


# --------------------------------------------------
# ✅ SYNC STRIPE STATUS
# --------------------------------------------------
@router.post("/sync")
def sync_subscription(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    try:
        if not user.stripe_customer_id:
            return {"plan": user.plan, "status": user.subscription_status}

        sub = get_subscription(user.stripe_customer_id)
        
        if sub and sub.get("status") == "active":
            if user.plan != "pro":
                user.plan = "pro"
                user.subscription_status = "active"
                if hasattr(user, "is_subscribed"):
                    user.is_subscribed = True
                db.commit()
                print("✅ Synced user to PRO manually")
        else:
            if user.plan != "free" and user.plan != "admin":
                user.plan = "free"
                user.subscription_status = "inactive"
                if hasattr(user, "is_subscribed"):
                    user.is_subscribed = False
                db.commit()
                print("✅ Synced user to FREE manually")

        return {"plan": user.plan, "status": user.subscription_status}
    except Exception as e:
        print("❌ SYNC ERROR:", str(e))
        raise HTTPException(status_code=500, detail="Sync failed")



# --------------------------------------------------
# ❌ CANCEL SUBSCRIPTION
# --------------------------------------------------
@router.post("/cancel")
def cancel_user_subscription(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    try:
        if not user.stripe_customer_id:
            raise HTTPException(status_code=400, detail="No subscription found")

        print("⚠️ Cancelling subscription for user:", user.id)

        sub = get_subscription(user.stripe_customer_id)

        if not sub or not sub.get("subscription_id"):
            raise HTTPException(status_code=400, detail="No active subscription")

        cancel_subscription(sub["subscription_id"])

        # 🔥 Update DB
        user.subscription_status = "canceled"
        create_notification(
            db,
            user.id,
            "Subscription cancelled",
            "Your subscription was cancelled and will be downgraded.",
            "billing",
        )
        db.commit()

        print("✅ Subscription cancelled")

        return {"message": "Subscription cancelled successfully"}

    except HTTPException:
        raise

    except Exception as e:
        print("❌ CANCEL ERROR:", str(e))
        raise HTTPException(status_code=500, detail="Cancel failed")