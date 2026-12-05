'use client';

import React from 'react';
import { Uredjaj, Port, StatusPorta } from '@/types/mreza';
import { Server, Network, Shield, Zap, Router, Pencil, Trash2 } from 'lucide-react';

interface SwitchUredjajProps {
  uredjaj: Uredjaj;
  izabraniPortId?: string;
  onKlikNaPort: (port: Port) => void;
  onIzmeniUredjaj: (uredjaj: Uredjaj) => void;
  onObrisiUredjaj: (uredjaj: Uredjaj) => void;
}

const bojeStatusa: Record<StatusPorta, string> = {
  free: 'bg-zinc-800 border-zinc-600 text-zinc-400 hover:border-zinc-400',
  active: 'bg-emerald-950/90 border-emerald-500 text-emerald-300 shadow-[0_0_8px_rgba(16,185,129,0.3)]',
  uplink: 'bg-blue-950/90 border-blue-500 text-blue-300 shadow-[0_0_8px_rgba(59,130,246,0.3)]',
  reserved: 'bg-amber-950/90 border-amber-500 text-amber-300',
  faulty: 'bg-red-950/90 border-red-500 text-red-300',
};

export default function SwitchUredjaj({
  uredjaj,
  izabraniPortId,
  onKlikNaPort,
  onIzmeniUredjaj,
  onObrisiUredjaj,
}: SwitchUredjajProps) {
  const sortiraniPortovi = [...(uredjaj.ports || [])].sort(
    (a, b) => a.port_number - b.port_number
  );

  const imaSfpUplink =
    uredjaj.device_type === 'switch' &&
    sortiraniPortovi.length === uredjaj.port_count + 4;

  const glavniPortovi = imaSfpUplink
    ? sortiraniPortovi.slice(0, uredjaj.port_count)
    : sortiraniPortovi;

  const sfpPortovi = imaSfpUplink
    ? sortiraniPortovi.slice(uredjaj.port_count)
    : [];

  const gornjiRed = glavniPortovi.filter((_, idx) => idx % 2 === 0);
  const donjiRed = glavniPortovi.filter((_, idx) => idx % 2 === 1);

  const sfpGornji = sfpPortovi.filter((_, idx) => idx % 2 === 0);
  const sfpDonji = sfpPortovi.filter((_, idx) => idx % 2 === 1);

  const renderIkonica = () => {
    switch (uredjaj.device_type) {
      case 'switch':
        return <Network className="w-4 h-4 text-emerald-400" />;
      case 'firewall':
        return <Shield className="w-4 h-4 text-red-400" />;
      case 'router':
        return <Router className="w-4 h-4 text-blue-400" />;
      case 'ups':
        return <Zap className="w-4 h-4 text-amber-400" />;
      default:
        return <Server className="w-4 h-4 text-zinc-400" />;
    }
  };

  const renderPortDugme = (port: Port, jeSfp = false) => {
    const jeIzabran = port.id === izabraniPortId;
    return (
      <button
        key={port.id}
        type="button"
        onClick={() => onKlikNaPort(port)}
        title={`${port.port_label}${port.vlan_id ? ` | VLAN ${port.vlan_id}` : ''}${
          port.endpoint_label ? ` | ${port.endpoint_label}` : ''
        }`}
        className={`relative w-9 h-10 rounded border flex flex-col items-center justify-center transition-all cursor-pointer select-none ${
          bojeStatusa[port.status]
        } ${jeIzabran ? 'ring-2 ring-white scale-105 z-10' : ''}`}
      >
        <span className="text-[10px] font-mono font-bold leading-none">
          {jeSfp ? `S${port.port_number - uredjaj.port_count}` : port.port_number}
        </span>

        <div
          className={`w-4 h-2.5 mt-1 rounded-xs border border-current opacity-60 ${
            jeSfp ? 'bg-blue-950/60' : 'bg-black/40'
          }`}
        />

        {port.vlan_id && (
          <span className="text-[8px] font-mono leading-none mt-0.5 text-white/90">
            v{port.vlan_id}
          </span>
        )}

        {(port.photo_url || port.notes) && (
          <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-sky-400 border border-zinc-950" />
        )}
      </button>
    );
  };

  return (
    <div className="bg-zinc-900 border border-zinc-700 rounded-lg p-3 shadow-lg">
      {/* Gornja traka uređaja */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 text-xs font-mono font-bold bg-zinc-800 text-zinc-300 rounded border border-zinc-700">
            U{uredjaj.u_position}
          </span>
          {renderIkonica()}
          <span className="font-mono font-bold text-sm text-white">
            {uredjaj.name}
          </span>
          {uredjaj.model && (
            <span className="text-xs text-zinc-400">({uredjaj.model})</span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-3 text-[11px] text-zinc-400">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" /> Aktivan
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-500" /> Uplink/SFP
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-zinc-500" /> Slobodan
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-500" /> Kvar
            </span>
          </div>

          {/* Dugmad za izmenu i brisanje uređaja */}
          <div className="flex items-center gap-1 border-l border-zinc-800 pl-2">
            <button
              type="button"
              onClick={() => onIzmeniUredjaj(uredjaj)}
              title="Izmeni naziv, model ili U poziciju uređaja"
              className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onObrisiUredjaj(uredjaj)}
              title="Obriši ovaj uređaj"
              className="p-1.5 rounded bg-zinc-800 hover:bg-red-950 text-zinc-400 hover:text-red-400 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Prednji panel sa portovima */}
      {glavniPortovi.length > 0 ? (
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex items-center gap-3 bg-zinc-950 p-2.5 rounded border border-zinc-800">
            <div className="flex flex-col gap-1.5">
              <div className="flex gap-1.5">
                {gornjiRed.map((port) => renderPortDugme(port, false))}
              </div>
              {donjiRed.length > 0 && (
                <div className="flex gap-1.5">
                  {donjiRed.map((port) => renderPortDugme(port, false))}
                </div>
              )}
            </div>

            {sfpPortovi.length > 0 && (
              <>
                <div className="w-px h-20 bg-zinc-800 mx-1" />
                <div className="flex flex-col gap-1.5">
                  <div className="flex gap-1.5">
                    {sfpGornji.map((port) => renderPortDugme(port, true))}
                  </div>
                  <div className="flex gap-1.5">
                    {sfpDonji.map((port) => renderPortDugme(port, true))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="text-xs text-zinc-500 italic py-2">
          Ovaj uređaj nema definisane mrežne portove (npr. UPS ili server).
        </div>
      )}
    </div>
  );
}
