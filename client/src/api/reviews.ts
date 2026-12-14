import api from './axios';

export interface Review {
  id: string;
  rating: number;
  comment: string;
  reviewer_name: string;
  created_at: string;
}

export interface ReviewsSummary {
  data:    Review[];
  count:   number;
  average: number;
  counts:  Record<string, number>;
}

export const getReviews = async (
  target_type: 'product' | 'service',
  target_id: string,
): Promise<ReviewsSummary> => {
  const res = await api.get('/reviews', { params: { target_type, target_id } });
  return res.data;
};

export const submitReview = async (
  target_type: 'product' | 'service',
  target_id: string,
  rating: number,
  comment: string,
): Promise<Review> => {
  const res = await api.post('/reviews', { target_type, target_id, rating, comment });
  return res.data;
};

export const deleteReview = async (review_id: string): Promise<void> => {
  await api.delete(`/reviews/${review_id}`);
};
