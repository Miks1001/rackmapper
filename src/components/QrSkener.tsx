'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { X, Camera, AlertCircle } from 'lucide-react';

interface QrSkenerProps {
  onSkenirano: (qrToken: string) => void;
  onZatvori: () => void;
}

export default function QrSkener({ onSkenirano, onZatvori }: QrSkenerProps) {
  const [greska, setGreska] = useState<string | null>(null);
  const skenerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    const elementId = 'rackmapper-qr-reader';
    const html5QrCode = new Html5Qrcode(elementId);
    skenerRef.current = html5QrCode;

    html5QrCode
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          // Izvlačimo ?qr=TOKEN iz linka ili uzimamo direktan token
          let token = decodedText.trim();
          try {
            const url = new URL(decodedText);
            const param = url.searchParams.get('qr');
            if (param) token = param;
          } catch {
            // Nije pun URL, koristimo direktan tekst
          }

          html5QrCode
            .stop()
            .then(() => {
              html5QrCode.clear();
              onSkenirano(token);
            })
            .catch(() => onSkenirano(token));
        },
        () => {
          // Ignorišemo frejmove bez QR koda
        }
      )
      .catch((err) => {
        setGreska(
          'Nije moguće pokrenuti kameru. Proveri dozvole za kameru u browseru (' +
            String(err) +
            ').'
        );
      });

    return () => {
      if (skenerRef.current && skenerRef.current.isScanning) {
        skenerRef.current
          .stop()
          .then(() => skenerRef.current?.clear())
          .catch(() => {});
      }
    };
  }, [onSkenirano]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-4">
      <div className="bg-zinc-900 border border-zinc-700 rounded-xl max-w-md w-full p-5 text-white shadow-2xl">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-sm">Skeniraj QR nalepnicu ormara</h3>
          </div>
          <button
            onClick={onZatvori}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {greska ? (
          <div className="p-4 rounded-lg bg-red-950/50 border border-red-800 text-xs text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{greska}</span>
          </div>
        ) : (
          <div className="space-y-3">
            <div
              id="rackmapper-qr-reader"
              className="w-full overflow-hidden rounded-lg border border-zinc-700 bg-black"
            />
            <p className="text-xs text-center text-zinc-400">
              Uperi kameru u QR nalepnicu na vratima Rack ormara.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
