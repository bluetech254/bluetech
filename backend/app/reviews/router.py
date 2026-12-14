"""
reviews/router.py — Product and service reviews.

Public:        GET  /api/v1/reviews?target_type=&target_id=
Authenticated: POST /api/v1/reviews            (one review per user per target)
               DELETE /api/v1/reviews/{id}     (own review only)
Admin:         DELETE /api/v1/admin/reviews/{id}
"""
import logging
from uuid import UUID

from auth.dependencies import get_current_user, get_optional_user
from admin_auth.dependencies import get_current_admin
from core.db import db
from fastapi import APIRouter, Depends, HTTPException, Query
from reviews.models import ReviewCreate

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Reviews"])


@router.get("/api/v1/reviews")
def get_reviews(
    target_type: str = Query(...),
    target_id: str   = Query(...),
    limit: int       = Query(50, ge=1, le=100),
):
    """Get reviews for a product or service."""
    try:
        resp = (
            db.table("reviews")
            .select("id, rating, comment, reviewer_name, created_at")
            .eq("target_type", target_type)
            .eq("target_id", target_id)
            .eq("is_visible", True)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        reviews = resp.data or []

        # Compute summary
        if reviews:
            avg = round(sum(r["rating"] for r in reviews) / len(reviews), 1)
            counts = {i: 0 for i in range(1, 6)}
            for r in reviews:
                counts[r["rating"]] += 1
        else:
            avg = 0.0
            counts = {i: 0 for i in range(1, 6)}

        return {
            "data":    reviews,
            "count":   len(reviews),
            "average": avg,
            "counts":  counts,
        }
    except Exception as e:
        logger.error(f"Get reviews error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/api/v1/reviews")
def create_review(
    body: ReviewCreate,
    user_id: str = Depends(get_current_user),
):
    """Submit a review. One review per user per target."""
    try:
        # Check for duplicate
        existing = (
            db.table("reviews")
            .select("id")
            .eq("user_id", user_id)
            .eq("target_type", body.target_type)
            .eq("target_id", body.target_id)
            .execute()
        )
        if existing.data:
            raise HTTPException(status_code=400, detail="You have already reviewed this item.")

        # Fetch reviewer name from users table
        user_resp = db.table("users").select("full_name").eq("id", user_id).single().execute()
        reviewer_name = (user_resp.data or {}).get("full_name", "Anonymous")

        resp = db.table("reviews").insert({
            "user_id":       user_id,
            "target_type":   body.target_type,
            "target_id":     body.target_id,
            "rating":        body.rating,
            "comment":       body.comment,
            "reviewer_name": reviewer_name,
            "is_visible":    True,
        }).execute()

        return resp.data[0]
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Create review error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/api/v1/reviews/{review_id}")
def delete_own_review(
    review_id: UUID,
    user_id: str = Depends(get_current_user),
):
    """Delete your own review."""
    try:
        existing = db.table("reviews").select("id, user_id").eq("id", str(review_id)).single().execute()
        if not existing.data:
            raise HTTPException(status_code=404, detail="Review not found.")
        if existing.data["user_id"] != user_id:
            raise HTTPException(status_code=403, detail="Not your review.")
        db.table("reviews").delete().eq("id", str(review_id)).execute()
        return {"status": "deleted"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Delete review error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/api/v1/admin/reviews/{review_id}")
def admin_delete_review(
    review_id: UUID,
    admin: dict = Depends(get_current_admin),
):
    """Admin: remove any review."""
    try:
        db.table("reviews").delete().eq("id", str(review_id)).execute()
        return {"status": "deleted"}
    except Exception as e:
        logger.error(f"Admin delete review error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
