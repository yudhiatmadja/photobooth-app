import Photobooth from "@/components/Photobooth";

export default async function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  // Await the params before using them
  const { roomId } = await params;

  return (
    <main className="min-h-screen bg-gray-900 text-white">
      <h1 className="text-3xl font-bold text-center py-4">Photobooth Room: {roomId}</h1>
      <Photobooth roomId={roomId} />
    </main>
  );
}