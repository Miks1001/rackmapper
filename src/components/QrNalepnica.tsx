'use client';

import React, { useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, Printer, X } from 'lucide-react';
import { RackOrmar } from '@/types/mreza';

interface QrNalepnicaProps {
  ormar: RackOrmar;
  onZatvori: () => void;
}

export default function QrNalepnica({ ormar, onZatvori }: QrNalepnicaProps) {
  const nalepnicaRef = useRef<HTMLDivElement>(null);

  // URL koji se otvara kada tehničar skenira QR kod telefonom
  const qrUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?qr=${ormar.qr_code_token}`
      : `https://rackmapper.app/?qr=${ormar.qr_code_token}`;

  const handleStampaj = () => {
    const sadrzaj = nalepnicaRef.current?.innerHTML;
    if (!sadrzaj) return;

    const prozor = window.open('', '_blank', 'width=400,height=500');
    if (!prozor) return;

    prozor.document.write(`
      <html>
        <head>
          <title>QR Nalepnica - ${ormar.name}</title>
          <style>
            body {
              font-family: monospace;
              display: flex;
              justify-content: center;
              align-items: center;
              height: 100vh;
              margin: 0;
            }
            .etiketa {
              border: 2px solid #000;
              padding: 20px;
              text-align: center;
              border-radius: 8px;
              width: 240px;
            }
            h2 { margin: 10px 0 4px 0; font-size: 18px; }
            p { margin: 0; font-size: 11px; color: #444; }
          </style>
        </head>
        <body>
          <div class="etiketa">${sadrzaj}</div>
          <script>
            window.onload = function() { window.print(); window.close(); }
          </script>
        </body>
      </html>
    `);
    prozor.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="bg-zinc-900 border border-zinc-700 rounded-xl max-w-sm w-full p-5 text-white shadow-2xl">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-sm">QR Nalepnica za ormar</h3>
          </div>
          <button
            onClick={onZatvori}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pregled nalepnice za štampu */}
        <div
          ref={nalepnicaRef}
          className="bg-white text-black rounded-lg p-5 flex flex-col items-center justify-center text-center mx-auto max-w-[240px]"
        >
          <QRCodeSVG value={qrUrl} size={160} level="H" />
          <h2 className="font-mono font-bold text-base mt-3">{ormar.name}</h2>
          <p className="font-mono text-[10px] text-zinc-600 mt-0.5">
            ID: {ormar.qr_code_token}
          </p>
          <p className="text-[9px] text-zinc-500 mt-2">
            Skeniraj za šemu portova
          </p>
        </div>

        <p className="text-xs text-zinc-400 text-center mt-4">
          Zalepi ovu nalepnicu na vrata rack ormara. Skeniranje kamerom telefona
          direktno otvara ovaj ormar.
        </p>

        <button
          onClick={handleStampaj}
          className="mt-4 w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-2.5 rounded-lg text-sm cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          Odštampaj nalepnicu
        </button>
      </div>
    </div>
  );
}
