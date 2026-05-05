import stripe
from app.core.config import settings

# 🔑 Stripe API key
stripe.api_key = settings.STRIPE_SECRET_KEY


# --------------------------------------------------
# ✅ CREATE CUSTOMER
# --------------------------------------------------
def create_customer(email: str):
    try:
        print("👤 Creating Stripe customer for:", email)

        customer = stripe.Customer.create(
            email=email
        )

        print("✅ Customer created:", customer.id)

        return customer.id

    except stripe.error.StripeError as e:
        print("❌ Stripe customer error:", str(e))
        raise Exception(f"Stripe customer creation failed: {str(e)}")


# --------------------------------------------------
# ✅ CREATE CHECKOUT SESSION (SUBSCRIPTION)
# --------------------------------------------------
def create_checkout_session(customer_id: str, user_id: int):
    try:
        if not customer_id:
            raise ValueError("customer_id is missing")

        if not settings.STRIPE_PRICE_ID:
            raise ValueError("STRIPE_PRICE_ID missing in .env")

        print("🚀 Creating checkout session for user:", user_id)

        session = stripe.checkout.Session.create(
            customer=customer_id,

            payment_method_types=["card"],

            line_items=[
                {
                    "price": settings.STRIPE_PRICE_ID,
                    "quantity": 1,
                }
            ],

            mode="subscription",

            # 🔥 VERY IMPORTANT (for webhook)
            client_reference_id=str(user_id),

            metadata={
                "user_id": str(user_id)
            },

            success_url="http://localhost:5173/success",
            cancel_url="http://localhost:5173/cancel",
        )

        print("✅ Checkout session created:", session.id)
        print("🔗 Checkout URL:", session.url)
        print("🔍 USER ID SENT:", user_id)

        # ✅ IMPORTANT: return only URL (safe for frontend)
        return {
            "checkout_url": session.url
        }

    except stripe.error.StripeError as e:
        print("❌ Stripe checkout error:", str(e))
        raise Exception(f"Stripe checkout error: {str(e)}")

    except Exception as e:
        print("❌ Checkout failed:", str(e))
        raise Exception(f"Checkout failed: {str(e)}")


# --------------------------------------------------
# ✅ GET SUBSCRIPTION (FROM STRIPE)
# --------------------------------------------------
def get_subscription(customer_id: str):
    try:
        if not customer_id:
            return {
                "plan": "free",
                "status": "inactive"
            }

        print("🔍 Fetching subscription for:", customer_id)

        subs = stripe.Subscription.list(
            customer=customer_id,
            limit=1
        )

        if not subs.data:
            return {
                "plan": "free",
                "status": "inactive"
            }

        sub = subs.data[0]

        print("✅ Subscription found:", sub.status)

        return {
            "plan": "pro" if sub.status == "active" else "free",
            "status": sub.status,
            "subscription_id": sub.id,
            "current_period_end": sub.current_period_end
        }

    except stripe.error.StripeError as e:
        print("❌ Stripe error:", str(e))
        raise Exception(f"Stripe error: {str(e)}")


# --------------------------------------------------
# ❌ CANCEL SUBSCRIPTION
# --------------------------------------------------
def cancel_subscription(subscription_id: str):
    try:
        if not subscription_id:
            raise ValueError("subscription_id missing")

        print("⚠️ Cancelling subscription:", subscription_id)

        stripe.Subscription.delete(subscription_id)

        return {
            "status": "cancelled"
        }

    except stripe.error.StripeError as e:
        print("❌ Cancel failed:", str(e))
        raise Exception(f"Cancel failed: {str(e)}")