'use client';

import { useEffect, useRef, useState } from 'react';
import io, { Socket } from 'socket.io-client';
import Peer, { Instance as PeerInstance, SignalData } from 'simple-peer';

// Daftar STUN server gratis dari Google.
const stunServers = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const Photobooth = ({ roomId }: { roomId: string }) => {
  const [myStream, setMyStream] = useState<MediaStream | null>(null);
  const [peerStream, setPeerStream] = useState<MediaStream | null>(null);
  const [combinedImage, setCombinedImage] = useState<string | null>(null);

  const myVideo = useRef<HTMLVideoElement>(null);
  const peerVideo = useRef<HTMLVideoElement>(null);
  const socket = useRef<Socket | null>(null);
  const peerRef = useRef<PeerInstance | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // 1. Hubungkan ke Signaling Server
    // Pastikan server Anda berjalan di port 8000
    socket.current = io('http://localhost:8000');

    // 2. Minta akses kamera & audio
    navigator.mediaDevices
      .getUserMedia({ video: true, audio: false })
      .then((stream) => {
        setMyStream(stream);
        if (myVideo.current) {
          myVideo.current.srcObject = stream;
        }

        // 3. Kirim event untuk bergabung ke room
        socket.current?.emit('join room', roomId);

        // 4. Handle event dari signaling server
        socket.current?.on('other user', (otherUserId: string) => {
          console.log('User lain ditemukan, membuat panggilan...');
          // Fix: Check if socket.current and socket.current.id exist
          if (socket.current?.id) {
            const peer = createPeer(otherUserId, socket.current.id, stream);
            peerRef.current = peer;
          } else {
            console.error('Socket ID tidak tersedia');
          }
        });

        socket.current?.on('user joined', (payload: { signal: SignalData; callerID: string }) => {
          console.log('Menerima panggilan dari user lain...');
          const peer = addPeer(payload.signal, payload.callerID, stream);
          peerRef.current = peer;
        });
        
        socket.current?.on('receiving returned signal', (payload: { signal: SignalData }) => {
          console.log('Menerima sinyal kembali...');
          peerRef.current?.signal(payload.signal);
        });

        socket.current?.on('capture now', captureAndSendImage);
      })
      .catch((error) => {
        console.error("Error accessing media devices.", error);
      });

    // Cleanup
    return () => {
      socket.current?.disconnect();
      peerRef.current?.destroy();
      // Clean up media stream
      myStream?.getTracks().forEach(track => track.stop());
    };

  }, [roomId]);
  
  // Fungsi untuk membuat koneksi Peer baru (untuk pemanggil)
  function createPeer(userToSignal: string, callerID: string, stream: MediaStream): PeerInstance {
    const peer = new Peer({
      initiator: true,
      trickle: false,
      stream,
      config: stunServers,
    });

    peer.on('signal', (signal: SignalData) => {
      socket.current?.emit('sending signal', { userToSignal, callerID, signal });
    });

    peer.on('stream', (stream: MediaStream) => {
      setPeerStream(stream);
      if (peerVideo.current) {
        peerVideo.current.srcObject = stream;
      }
    });

    peer.on('error', (error) => {
      console.error('Peer connection error:', error);
    });

    return peer;
  }

  // Fungsi untuk menambahkan Peer yang sudah ada (untuk penerima panggilan)
  function addPeer(incomingSignal: SignalData, callerID: string, stream: MediaStream): PeerInstance {
    const peer = new Peer({
      initiator: false,
      trickle: false,
      stream,
      config: stunServers,
    });

    peer.on('signal', (signal: SignalData) => {
      socket.current?.emit('returning signal', { signal, callerID });
    });

    peer.on('stream', (stream: MediaStream) => {
      setPeerStream(stream);
      if (peerVideo.current) {
        peerVideo.current.srcObject = stream;
      }
    });

    peer.on('error', (error) => {
      console.error('Peer connection error:', error);
    });
    
    peer.signal(incomingSignal);
    return peer;
  }
  
  // Fungsi untuk memulai pengambilan gambar
  const handleCaptureClick = () => {
    socket.current?.emit('trigger capture', roomId);
  };

  // Fungsi untuk menangkap frame video, menggambar di canvas, dan mengirim data
  const captureAndSendImage = () => {
     if (!myVideo.current || !canvasRef.current) return;
     
     const context = canvasRef.current.getContext('2d');
     if (context) {
        // Gambar video kita ke canvas
        context.drawImage(myVideo.current, 0, 0, 320, 240);
        const myImageData = canvasRef.current.toDataURL('image/jpeg');
        // Kirim gambar kita ke peer lain
        socket.current?.emit('send image', { roomId, imageData: myImageData });
     }
  };
  
  useEffect(() => {
    const handleCombineImages = (imageDataArray: string[]) => {
        if (!canvasRef.current || imageDataArray.length < 2) return;

        const ctx = canvasRef.current.getContext('2d');
        if (!ctx) return;
        
        const image1 = new Image();
        const image2 = new Image();
        image1.src = imageDataArray[0];
        image2.src = imageDataArray[1];
        
        let loadedImages = 0;
        const checkAllLoaded = () => {
            loadedImages++;
            if (loadedImages === 2) {
                // Clear canvas first
                ctx.clearRect(0, 0, 640, 240);
                // Draw both images
                ctx.drawImage(image1, 0, 0, 320, 240);
                ctx.drawImage(image2, 320, 0, 320, 240);
                setCombinedImage(canvasRef.current!.toDataURL('image/jpeg'));
            }
        };
        
        image1.onload = checkAllLoaded;
        image2.onload = checkAllLoaded;
        
        // Handle image loading errors
        image1.onerror = () => console.error('Failed to load image 1');
        image2.onerror = () => console.error('Failed to load image 2');
    };

    socket.current?.on('combine images', handleCombineImages);

    // Cleanup function for the effect
    return () => {
        socket.current?.off('combine images', handleCombineImages);
    };
  }, []);

  return (
    <div className="flex flex-col items-center p-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className='text-center'>
            <h2 className='font-bold mb-2'>Anda</h2>
            <video ref={myVideo} muted autoPlay className="w-80 h-60 bg-gray-800 rounded-lg" />
        </div>
         <div className='text-center'>
            <h2 className='font-bold mb-2'>Teman Anda</h2>
            <video ref={peerVideo} autoPlay className="w-80 h-60 bg-gray-800 rounded-lg" />
        </div>
      </div>

      <button 
        onClick={handleCaptureClick} 
        className="mt-4 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-500" 
        disabled={!peerStream}
      >
        Ambil Foto
      </button>
      
      {/* Canvas untuk proses penggabungan (disembunyikan dengan `hidden`) */}
      <canvas ref={canvasRef} width="640" height="240" className="hidden"></canvas>

      {/* Hasil Foto */}
      {combinedImage && (
        <div className="mt-6 border-4 border-gray-300 p-2">
            <h3 className="text-xl font-bold mb-2 text-center">Hasil Photobooth!</h3>
            <img src={combinedImage} alt="Combined Photobooth" />
            <a 
              href={combinedImage} 
              download="photobooth.jpg" 
              className="block text-center mt-2 text-blue-500 hover:underline"
            >
                Unduh Gambar
            </a>
        </div>
      )}
    </div>
  );
};

export default Photobooth;