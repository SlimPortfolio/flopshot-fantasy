// Room data is per-user and per-request, so this page should not be prerendered.
export const instant = false;

export default async function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  return <main className="p-8"><h1 className="text-2xl font-semibold">Room {roomId}</h1></main>;
}
