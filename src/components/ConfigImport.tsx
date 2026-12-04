'use client';

import React, { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Uredjaj, StatusPorta } from '@/types/mreza';
import { FileCode2, X, Upload, Loader2, CheckCircle2 } from 'lucide-react';

interface ConfigImportProps {
  uredjaji: Uredjaj[];
  onZatvori: () => void;
  onUvezeno: () => void;
}

interface ParsiraniPort {
  portNumber: number;
  portLabel: string;
  vlanId: number | null;
  endpointLabel: string | null;
  status: StatusPorta;
  notes: string | null;
}

export default function ConfigImport({
  uredjaji,
  onZatvori,
  onUvezeno,
}: ConfigImportProps) {
  const switchevi = uredjaji.filter((u) => (u.ports?.length || 0) > 0);
  const [izabraniUredjajId, setIzabraniUredjajId] = useState<string>(
    switchevi[0]?.id || ''
  );
  const [konfiguracija, setKonfiguracija] = useState('');
  const [obradaUToku, setObradaUToku] = useState(false);
  const [rezultatPoruka, setRezultatPoruka] = useState<string | null>(null);

  // Parser za Cisco IOS / IOS-XE (npr. Catalyst 2960, 9200L, 9300)
  const parsirajCiscoConfig = (tekst: string): ParsiraniPort[] => {
    const blokovi = tekst.split(/^interface\s+/gim);
    const rezultat: ParsiraniPort[] = [];

    for (let i = 1; i < blokovi.length; i++) {
      const linije = blokovi[i].split('\n');
      const prvaLinija = linije[0].trim();

      // Preskačemo VLAN, Loopback, Port-channel i Management interfejse
      if (/^(Vlan|Loopback|Port-channel|Tunnel|Null|Bluetooth)/i.test(prvaLinija)) {
        continue;
      }

      // Izvlačimo broj porta (npr. GigabitEthernet1/0/14 -> 14, FastEthernet0/5 -> 5)
      const brojMatch = prvaLinija.match(/(\d+)\s*$/);
      if (!brojMatch) continue;

      const portNumber = parseInt(brojMatch[1], 10);

      // Skraćujemo naziv interfejsa (npr. GigabitEthernet1/0/1 -> Gi1/0/1)
      const portLabel = prvaLinija
        .replace(/^TenGigabitEthernet/i, 'Te')
        .replace(/^TwoGigabitEthernet/i, 'Tw')
        .replace(/^GigabitEthernet/i, 'Gi')
        .replace(/^FastEthernet/i, 'Fa');

      let description: string | null = null;
      let vlanId: number | null = null;
      let jeTrunk = false;
      let jeShutdown = false;

      for (let j = 1; j < linije.length; j++) {
        const l = linije[j].trim();
        if (l === '!' || l === '') break;

        if (l.startsWith('description ')) {
          description = l.replace('description ', '').trim();
        } else if (l.startsWith('switchport access vlan ')) {
          const v = parseInt(l.replace('switchport access vlan ', '').trim(), 10);
          if (!isNaN(v)) vlanId = v;
        } else if (l.includes('switchport mode trunk')) {
          jeTrunk = true;
        } else if (l === 'shutdown') {
          jeShutdown = true;
        }
      }

      let status: StatusPorta = 'free';
      if (jeTrunk) {
        status = 'uplink';
      } else if (!jeShutdown && (description || vlanId)) {
        status = 'active';
      }

      rezultat.push({
        portNumber,
        portLabel,
        vlanId,
        endpointLabel: description,
        status,
        notes: jeShutdown ? 'Administratively down (shutdown)' : null,
      });
    }

    return rezultat;
  };

  const handleUvoz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!izabraniUredjajId || !konfiguracija.trim()) return;

    const ciljniUredjaj = switchevi.find((u) => u.id === izabraniUredjajId);
    if (!ciljniUredjaj || !ciljniUredjaj.ports) return;

    setObradaUToku(true);
    setRezultatPoruka(null);

    try {
      const parsirani = parsirajCiscoConfig(konfiguracija);

      if (parsirani.length === 0) {
        alert(
          'Nije pronađen nijedan fizički interfejs u tekstu. Proveri da li si nalepio deo sa "interface GigabitEthernet...".'
        );
        setObradaUToku(false);
        return;
      }

      let azurirano = 0;

      for (const p of parsirani) {
        const postojeciPort = ciljniUredjaj.ports.find(
          (dbPort) => dbPort.port_number === p.portNumber
        );

        if (postojeciPort) {
          const { error } = await supabase
            .from('ports')
            .update({
              port_label: p.portLabel,
              vlan_id: p.vlanId,
              endpoint_label: p.endpointLabel,
              status: p.status,
              notes: p.notes ?? postojeciPort.notes,
              updated_at: new Date().toISOString(),
            })
            .eq('id', postojeciPort.id);

          if (!error) azurirano++;
        }
      }

      setRezultatPoruka(`Uspešno ažurirano ${azurirano} portova!`);
      setTimeout(() => {
        onUvezeno();
        onZatvori();
      }, 1000);
    } catch (err: unknown) {
      alert('Greška pri obradi konfiguracije: ' + (err as Error).message);
    } finally {
      setObradaUToku(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="bg-zinc-900 border border-zinc-700 rounded-xl max-w-2xl w-full p-5 text-white shadow-2xl">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <FileCode2 className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-sm">
              Uvoz iz Cisco konfiguracije (show running-config)
            </h3>
          </div>
          <button
            onClick={onZatvori}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {switchevi.length === 0 ? (
          <p className="text-sm text-zinc-400 py-6 text-center">
            Prvo dodaj bar jedan Switch ili Patch Panel sa portovima u ovaj ormar.
          </p>
        ) : (
          <form onSubmit={handleUvoz} className="space-y-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Izaberi ciljni uređaj u ormaru
              </label>
              <select
                value={izabraniUredjajId}
                onChange={(e) => setIzabraniUredjajId(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
              >
                {switchevi.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.ports?.length} portova)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Nalepi deo konfiguracije sa interfejsima:
              </label>
              <textarea
                rows={10}
                required
                value={konfiguracija}
                onChange={(e) => setKonfiguracija(e.target.value)}
                placeholder={`Primer:\ninterface GigabitEthernet1/0/1\n description Kancelarija 101 - PC\n switchport access vlan 10\n switchport mode access\n!\ninterface GigabitEthernet1/0/48\n description Uplink ka Core Routeru\n switchport mode trunk\n!`}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-3 text-xs font-mono text-emerald-300 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              {rezultatPoruka ? (
                <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  {rezultatPoruka}
                </span>
              ) : (
                <span className="text-[11px] text-zinc-500">
                  Automatski prepoznaje opis (description), VLAN, Trunk (Uplink) i Shutdown portove.
                </span>
              )}

              <button
                type="submit"
                disabled={obradaUToku}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium px-4 py-2 rounded-lg text-sm cursor-pointer"
              >
                {obradaUToku ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                Primeni na portove
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
