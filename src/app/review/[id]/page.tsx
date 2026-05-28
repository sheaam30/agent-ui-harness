import { ReviewDetailShell } from '../../../components/ReviewDetailShell';

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReviewDetailShell ticketId={id} />;
}
