'use client';

import React from 'react';
import { Uredjaj, Port, StatusPorta } from '@/types/mreza';
import {
  Server,
  Network,
  Shield,
  Zap,
  Router,
  Pencil,
  Trash2,
  HardDrive,
  Monitor,
  GripHorizontal,
  Hash,
  ExternalLink,
} from 'lucide-react';

interface SwitchUredjajProps {
  uredjaj: Uredjaj;
  izabraniPortId?: string;
  onKlikNaPort: (port: Port) => void;
  onIzmeniUredjaj: (uredjaj: Uredjaj) => void;
  onObrisiUredjaj: (uredjaj: Uredjaj) => void;
  onNumerisiPatchPanel?: (uredjaj: Uredjaj) => void;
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
  onNumerisiPatchPanel,
}: SwitchUredjajProps) {
  const sortiraniPortovi = [...(uredjaj.ports || [])].sort(
    (a, b) => a.port_number - b.port_number
  );

  const ukupnoPortova = sortiraniPortovi.length;
  const zauzetoPortova = sortiraniPortovi.filter(
    (p) => p.status === 'active' || p.status === 'uplink' || p.status === 'reserved'
  ).length;
  const kvarPortova = sortiraniPortovi.filter((p) => p.status === 'faulty').length;
  const slobodnoPortova = ukupnoPortova - zauzetoPortova - kvarPortova;
  const procenatZauzetosti =
    ukupnoPortova > 0 ? Math.round((zauzetoPortova / ukupnoPortova) * 100) : 0;

  const jePatchPanel = uredjaj.device_type === 'patch_panel';
  const jeOrganizator = uredjaj.device_type === 'cable_mgmt';
  const visinaU = uredjaj.u_height || 1;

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
      case 'nas':
        return <HardDrive className="w-4 h-4 text-purple-400" />;
      case 'kvm':
        return <Monitor className="w-4 h-4 text-cyan-400" />;
      case 'cable_mgmt':
        return <GripHorizontal className="w-4 h-4 text-zinc-400" />;
      default:
        return <Server className="w-4 h-4 text-sky-400" />;
    }
  };

  const dohvatiPrikazaniBroj = (port: Port, jeSfp: boolean) => {
    if (jeSfp) return `S${port.port_number - uredjaj.port_count}`;
    if (jePatchPanel && port.port_label) {
      const ociscen = port.port_label.replace(/^PP-0?/i, '').trim();
      return ociscen || String(port.port_number);
    }
    return String(port.port_number);
  };

  const renderPortDugme = (port: Port, jeSfp = false) => {
    const jeIzabran = port.id === izabraniPortId;
    const tekstBroja = dohvatiPrikazaniBroj(port, jeSfp);

    return (
      <button
        key={port.id}
        type="button"
        onClick={() => onKlikNaPort(port)}
        title={`${port.port_label}${port.vlan_id ? ` | VLAN ${port.vlan_id}` : ''}${
          port.endpoint_label ? ` | ${port.endpoint_label}` : ''
        }`}
        className={`relative min-w-[38px] px-1 h-10 rounded border flex flex-col items-center justify-center transition-all cursor-pointer select-none ${
          bojeStatusa[port.status]
        } ${jeIzabran ? 'ring-2 ring-white scale-105 z-10' : ''}`}
      >
        <span
          className={`font-mono font-bold leading-none ${
            tekstBroja.length >= 4 ? 'text-[8.5px]' : 'text-[10px]'
          }`}
        >
          {tekstBroja}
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

  // Kompaktan prikaz za Cable Management (Organizator kablova)
  if (jeOrganizator) {
    return (
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg px-3 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 text-xs font-mono font-bold bg-zinc-800 text-zinc-400 rounded border border-zinc-700">
            U{uredjaj.u_position}
          </span>
          {renderIkonica()}
          <span className="font-mono text-xs text-zinc-400">{uredjaj.name}</span>
          <span className="text-[11px] text-zinc-600 hidden sm:inline">
            — Horizontalni organizator kablova (1U) —
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onIzmeniUredjaj(uredjaj)}
            className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onObrisiUredjaj(uredjaj)}
            className="p-1 rounded bg-zinc-800 hover:bg-red-950 text-zinc-400 hover:text-red-400 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`bg-zinc-900 border border-zinc-700 rounded-lg p-3 shadow-lg ${
        visinaU >= 4 ? 'py-6' : visinaU >= 2 ? 'py-4' : ''
      }`}
    >
      {/* Gornja traka uređaja */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-zinc-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2 py-0.5 text-xs font-mono font-bold bg-zinc-800 text-zinc-300 rounded border border-zinc-700">
            U{uredjaj.u_position} {visinaU > 1 ? `(${visinaU}U)` : ''}
          </span>
          {renderIkonica()}
          <span className="font-mono font-bold text-sm text-white">
            {uredjaj.name}
          </span>
          {uredjaj.model && (
            <span className="text-xs text-zinc-400">({uredjaj.model})</span>
          )}

          {/* IP adresa i Serijski broj ako su uneti */}
          {uredjaj.ip_address && (
            <a
              href={`http://${uredjaj.ip_address}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-[11px] font-mono bg-sky-950/60 text-sky-300 border border-sky-700/60 px-2 py-0.5 rounded hover:bg-sky-900/60"
              title="Otvori IP adresu uređaja u novom tabu"
            >
              IP: {uredjaj.ip_address}
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}

          {uredjaj.serial_number && (
            <span className="text-[11px] font-mono bg-zinc-950 text-zinc-400 border border-zinc-800 px-2 py-0.5 rounded">
              S/N: {uredjaj.serial_number}
            </span>
          )}

          {/* Statistika zauzetosti uređaja */}
          {ukupnoPortova > 0 && (
            <div className="flex items-center gap-2 ml-1 bg-zinc-950 border border-zinc-800 px-2.5 py-0.5 rounded-full text-[11px] font-mono">
              <span className="text-emerald-400 font-semibold">
                {zauzetoPortova}/{ukupnoPortova} zauzeto
              </span>
              <span className="text-zinc-600">•</span>
              <span className="text-zinc-400">{slobodnoPortova} slobodno</span>
              {kvarPortova > 0 && (
                <>
                  <span className="text-zinc-600">•</span>
                  <span className="text-red-400">{kvarPortova} kvar</span>
                </>
              )}
              <div className="w-12 h-1.5 bg-zinc-800 rounded-full overflow-hidden hidden md:block">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${procenatZauzetosti}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Dugme za grupno numerisanje celog Patch Panela */}
          {jePatchPanel && onNumerisiPatchPanel && (
            <button
              type="button"
              onClick={() => onNumerisiPatchPanel(uredjaj)}
              title="Automatski numeriši sve portove na ovom Patch Panelu od željenog broja (npr. 101)"
              className="flex items-center gap-1 text-xs font-mono bg-zinc-800 hover:bg-emerald-950 text-emerald-400 border border-zinc-700 hover:border-emerald-500 px-2.5 py-1 rounded cursor-pointer"
            >
              <Hash className="w-3.5 h-3.5" />
              Numeriši
            </button>
          )}

          {/* Dugmad za izmenu i brisanje uređaja */}
          <div className="flex items-center gap-1 border-l border-zinc-800 pl-2">
            <button
              type="button"
              onClick={() => onIzmeniUredjaj(uredjaj)}
              title="Izmeni uređaj (naziv, IP, S/N, visinu U)"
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
        <div className="text-xs text-zinc-500 italic py-1">
          Uređaj bez patch/switch portova ({uredjaj.device_type.toUpperCase()}).
        </div>
      )}
    </div>
  );
}
