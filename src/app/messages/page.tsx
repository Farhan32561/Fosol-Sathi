import { MessageCenter } from "@/components/communication/MessageCenter";

interface MessagesPageProps {
  searchParams: Promise<{ peerId?: string }>;
}

export default async function MessagesPage({ searchParams }: MessagesPageProps) {
  const params = await searchParams;
  return (
    <main className="min-h-screen bg-[#F5F7EF] pb-20">
      <MessageCenter initialPeerId={params.peerId} />
    </main>
  );
}
