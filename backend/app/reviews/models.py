from pydantic import BaseModel, Field
from typing import Literal


class ReviewCreate(BaseModel):
    target_type: Literal["product", "service"]
    target_id: str
    rating: int = Field(..., ge=1, le=5)
    comment: str = Field(..., min_length=5, max_length=1000)
