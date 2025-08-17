// server.js
const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const roomImages = {};

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", // Izinkan koneksi dari mana saja untuk development
    methods: ["GET", "POST"]
  }
});

const users = {};

io.on('connection', socket => {
  // User bergabung ke sebuah room
  socket.on("join room", roomID => {
    if (users[roomID]) {
      const otherUser = users[roomID][0];
      if (otherUser) {
        socket.emit("other user", otherUser);
        socket.to(otherUser).emit("user joined", socket.id);
      }
    } else {
      users[roomID] = [socket.id];
    }
  });

  // Mengirimkan sinyal WebRTC (offer/answer)
  socket.on("offer", payload => {
    io.to(payload.target).emit("offer", payload);
  });

  socket.on("answer", payload => {
    io.to(payload.target).emit("answer", payload);
  });

  // Mengirimkan ICE candidates
  socket.on("ice-candidate", incoming => {
    io.to(incoming.target).emit("ice-candidate", incoming.candidate);
  });

  socket.on('trigger capture', (roomId) => {
    io.in(roomId).emit('capture now');
  });

  socket.on('send image', ({ roomId, imageData }) => {
    if (!roomImages[roomId]) {
      roomImages[roomId] = [];
    }
    roomImages[roomId].push(imageData);

    // Jika sudah ada 2 gambar, gabungkan dan kirim kembali
    if (roomImages[roomId].length === 2) {
      io.in(roomId).emit('combine images', roomImages[roomId]);
      // Reset untuk pengambilan berikutnya
      delete roomImages[roomId];
    }
  });

  socket.on('disconnect', () => {
    // Cari semua room yang diikuti socket ini
    socket.rooms.forEach(roomId => {
      if (roomId !== socket.id) { // socket.id juga dianggap sebagai "room"
        // Hapus socket dari room
        socket.leave(roomId);

        // Kirim info ke user lain di room
        io.in(roomId).emit('user disconnected', { socketId: socket.id });

        // Kalau room sudah kosong, bersihkan data gambar juga
        if (io.sockets.adapter.rooms.get(roomId)?.size === 0) {
          delete roomImages[roomId];
        }
      }
    });

    console.log(`Socket ${socket.id} disconnected`);
  });

  
});

const PORT = 8000;
server.listen(PORT, () => console.log(`Signaling server is running on port ${PORT}`));