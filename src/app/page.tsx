'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function HomePage() {
  const [roomId, setRoomId] = useState('');
  const router = useRouter();

  // Fungsi untuk membuat room baru dengan ID acak
  const createRoom = () => {
    // Membuat ID sederhana, contoh: 'abc-123-xyz'
    const newRoomId = `${Math.random().toString(36).substring(2, 5)}-${Math.random().toString(36).substring(2, 5)}-${Math.random().toString(36).substring(2, 5)}`;
    router.push(`/room/${newRoomId}`);
  };

  // Fungsi untuk bergabung ke room yang sudah ada
  const joinRoom = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (roomId.trim() !== '') {
      router.push(`/room/${roomId.trim()}`);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gray-900 text-white p-8">
      <div className="text-center">
        <h1 className="text-5xl font-bold mb-2">Photobooth Online</h1>
        <p className="text-lg text-gray-400 mb-12">Buat foto kenangan bersama pacar di mana pun berada.</p>
      </div>

      <div className="w-full max-w-sm">
        {/* Opsi 1: Buat Room Baru */}
        <button
          onClick={createRoom}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-lg text-lg transition-colors duration-200"
        >
          Buat Room Baru
        </button>

        <div className="my-6 flex items-center">
          <hr className="w-full border-gray-600" />
          <span className="px-4 text-gray-500 font-semibold">ATAU</span>
          <hr className="w-full border-gray-600" />
        </div>

        {/* Opsi 2: Gabung Room */}
        <form onSubmit={joinRoom} className="flex flex-col gap-4">
          <input
            type="text"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            placeholder="Masukkan ID Room..."
            className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-4 rounded-lg text-lg transition-colors duration-200"
          >
            Gabung Room
          </button>
        </form>
      </div>
    </main>
  );
}