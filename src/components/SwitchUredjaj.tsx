'use client';

import React from 'react';
import { Port, Uredjaj, StatusPorta } from '@/types/mreza';
import { Server, Network, AlertCircle } from 'lucide-react';

interface SwitchUredjajProps {
  uredjaj: Uredjaj;
  izabraniPortId?: string | null;
  onKlikNaPort: (port: Port) => void;
}

// Boje za svaki status porta (kao LED diode na switch-u)
const bojeStatusa: Record<StatusPorta, string> = {
  free: 'bg-slate-800 border-slate-600 text-slate-400 hover:border-slate-400',
  active: 'bg-emerald-950 border-emerald-500 text-emerald-300 shadow-[0_0_8px_rgba(16,185,129,0.4)]',
  uplink: 'bg-blue-950 border-blue-500 text-blue-300 shadow-[0_0_8px_rgba(59,130,246,0.4)]',
  faulty: 'bg-red-950 border-red-500 text-red-300',
  reserved: 'bg-amber-950 border-amber-500 text-amber-300',
};

export default function SwitchUredjaj({
  uredjaj,
  izabraniPortId,
  onKlikNaPort,
}: SwitchUredjajProps) {
  // Sortiramo portove po broju (1, 2, 3...)
  const sortiraniPortovi = [...(uredjaj.ports || [])].sort(
    (a, b) => a.port_number - b.port_number
  );

  // Delimo portove u grupe po 12 ili 24 za realističan izgled (gornji red neparni, donji parni)
  const gornjiRed = sortiraniPortovi.filter((p) => p.port_number % 2 !== 0);
  const donjiRed = sortiraniPortovi.filter((p) => p.port_number % 2 === 0);

  const renderPort = (port: Port) => {
    const jeIzabran = port.id === izabraniPortId;

    return (
      <button
        key={port.id}
        type="button"
        onClick={() => onKlikNaPort(port)}
        title={`${port.port_label} | ${port.endpoint_label || 'Slobodan port'} ${
          port.vlan_id ? `(VLAN ${port.vlan_id})` : ''
        }`}
        className={`
          relative flex flex-col items-center justify-between
          w-9 h-10 rounded border-2 transition-all cursor-pointer select-none
          ${bojeStatusa[port.status]}
          ${jeIzabran ? 'ring-2 ring-white scale-110 z-10' : 'hover:scale-105'}
        `}
      >
        {/* Broj porta na vrhu */}
        <span className="text-[9px] font-mono font-bold leading-none pt-0.5">
          {port.port_number}
        </span>

        {/* Vizuelni otvor RJ45 konektora */}
        <div className="w-5 h-4 bg-black/70 rounded-xs border border-white/10 flex items-end justify-center pb-0.5">
          {/* VLAN oznaka ako postoji */}
          {port.vlan_id && (
            <span className="text-[7px] font-mono text-white/90 leading-none">
              v{port.vlan_id}
            </span>
          )}
        </div>

        {/* Tačkica ako port ima zakačenu sliku ili napomenu */}
        {(port.photo_url || port.notes) && (
          <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-sky-400" />
        )}
      </button>
    );
  };

  return (
    <div className="w-full bg-zinc-900 border-2 border-zinc-700 rounded-md p-3 shadow-lg text-white">
      {/* Gornja traka sa nazivom uređaja i modelom (kao prednja maska switch-a) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-3 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <span className="px-1.5 py-0.5 text-[10px] font-mono bg-zinc-800 text-zinc-400 rounded border border-zinc-700">
            U{uredjaj.u_position}
          </span>
          {uredjaj.device_type === 'patch_panel' ? (
            <Network className="w-4 h-4 text-amber-400" />
          ) : (
            <Server className="w-4 h-4 text-emerald-400" />
          )}
          <span className="font-mono font-bold text-sm tracking-wide">
            {uredjaj.name}
          </span>
          {uredjaj.model && (
            <span className="text-xs text-zinc-400 hidden sm:inline">
              ({uredjaj.model})
            </span>
          )}
        </div>

        {/* Kratka legenda statusa */}
        <div className="flex items-center gap-3 text-[10px] text-zinc-400">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> Aktivan
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-blue-500" /> Uplink
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-slate-600" /> Slobodan
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-red-500" /> Kvar
          </span>
        </div>
      </div>

      {/* Mreža portova (horizontalni skrol na manjim ekranima telefona) */}
      {sortiraniPortovi.length > 0 ? (
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex flex-col gap-1.5 min-w-max bg-zinc-950 p-2.5 rounded border border-zinc-800">
            {/* Gornji red (neparni portovi: 1, 3, 5...) */}
            <div className="flex gap-1.5">{gornjiRed.map(renderPort)}</div>
            {/* Donji red (parni portovi: 2, 4, 6...) */}
            <div className="flex gap-1.5">{donjiRed.map(renderPort)}</div>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-xs text-zinc-500 py-2">
          <AlertCircle className="w-4 h-4" />
          Ovaj uređaj nema definisane mrežne portove (npr. UPS ili server).
        </div>
      )}
    </div>
  );
}
