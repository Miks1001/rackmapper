'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import {
  ChangeLogZapis,
  KategorijaPromene,
  Lokacija,
  RackOrmar,
} from '@/types/mreza';
import {
  Send,
  Search,
  Trash2,
  Shield,
  Network,
  Server,
  Wrench,
  Clock,
  MapPin,
  Loader2,
  Pencil,
  Check,
  X,
} from 'lucide-react';

interface ChangeLogFeedProps {
  orgId: string;
  userEmail?: string;
  lokacije: Lokacija[];
  ormari: RackOrmar[];
}

const stilKategorije: Record<
  KategorijaPromene,
  { label: string; badge: string }
> = {
  network: {
    label: 'Mreža / VLAN',
    badge: 'bg-emerald-950 text-emerald-300 border-emerald-600/50',
  },
  firewall: {
    label: 'Firewall / VPN',
    badge: 'bg-red-950 text-red-300 border-red-600/50',
  },
  server: {
    label: 'Server / Servis',
    badge: 'bg-sky-950 text-sky-300 border-sky-600/50',
  },
  hardware: {
    label: 'Hardver / Kablovi',
    badge: 'bg-amber-950 text-amber-300 border-amber-600/50',
  },
  maintenance: {
    label: 'Održavanje / Backup',
    badge: 'bg-purple-950 text-purple-300 border-purple-600/50',
  },
};

export default function ChangeLogFeed({
  orgId,
  userEmail,
  lokacije,
  ormari,
}: ChangeLogFeedProps) {
  const [zapisi, setZapisi] = useState<ChangeLogZapis[]>([]);
  const [ucitavanje, setUcitavanje] = useState(true);

  // Forma za brzi upis nove promene
  const [kategorija, setKategorija] = useState<KategorijaPromene>('network');
  const [naslov, setNaslov] = useState('');
  const [detalji, setDetalji] = useState('');
  const [lokacijaId, setLokacijaId] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [slanjeUToku, setSlanjeUToku] = useState(false);

  // Stanja za izmenu postojećeg zapisa
  const [editId, setEditId] = useState<string | null>(null);
  const [editKategorija, setEditKategorija] = useState<KategorijaPromene>('network');
  const [editNaslov, setEditNaslov] = useState('');
  const [editDetalji, setEditDetalji] = useState('');
  const [editLokacijaId, setEditLokacijaId] = useState('');
  const [editDeviceId, setEditDeviceId] = useState('');
  const [cuvanjeIzmene, setCuvanjeIzmene] = useState(false);

  // Pretraga istorije
  const [pretraga, setPretraga] = useState('');

  const ucitajZapise = useCallback(async () => {
    if (!orgId) return;
    setUcitavanje(true);
    const { data } = await supabase
      .from('change_logs')
      .select('*')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false })
      .limit(100);

    setZapisi((data as ChangeLogZapis[]) || []);
    setUcitavanje(false);
  }, [orgId]);

  useEffect(() => {
    ucitajZapise();
  }, [ucitajZapise]);

  const handleObjavi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!naslov.trim() || !orgId) return;

    setSlanjeUToku(true);
    const { error } = await supabase.from('change_logs').insert({
      organization_id: orgId,
      location_id: lokacijaId || null,
      device_id: deviceId || null,
      category: kategorija,
      title: naslov.trim(),
      details: detalji.trim() || null,
      author_email: userEmail || null,
    });

    setSlanjeUToku(false);

    if (error) {
      alert('Greška pri upisu promene: ' + error.message);
      return;
    }

    setNaslov('');
    setDetalji('');
    ucitajZapise();
  };

  const pokreniIzmenu = (zapis: ChangeLogZapis) => {
    setEditId(zapis.id);
    setEditKategorija(zapis.category);
    setEditNaslov(zapis.title);
    setEditDetalji(zapis.details || '');
    setEditLokacijaId(zapis.location_id || '');
    setEditDeviceId(zapis.device_id || '');
  };

  const handleSacuvajIzmenu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editId || !editNaslov.trim()) return;

    setCuvanjeIzmene(true);
    const { error } = await supabase
      .from('change_logs')
      .update({
        category: editKategorija,
        title: editNaslov.trim(),
        details: editDetalji.trim() || null,
        location_id: editLokacijaId || null,
        device_id: editDeviceId || null,
      })
      .eq('id', editId);

    setCuvanjeIzmene(false);

    if (error) {
      alert('Greška pri izmeni zapisa: ' + error.message);
      return;
    }

    setEditId(null);
    ucitajZapise();
  };

  const handleObrisi = async (id: string) => {
    const potvrda = window.confirm('Obrisati ovaj zapis iz dnevnika promena?');
    if (!potvrda) return;
    await supabase.from('change_logs').delete().eq('id', id);
    if (editId === id) setEditId(null);
    ucitajZapise();
  };

  const sviUredjaji = ormari.flatMap((o) =>
    (o.devices || []).map((d) => ({
      ...d,
      ormarNaziv: o.name,
    }))
  );

  const filtriraniZapisi = zapisi.filter((z) => {
    if (!pretraga.trim()) return true;
    const pojam = pretraga.toLowerCase();
    const lok = lokacije.find((l) => l.id === z.location_id);
    const ur = sviUredjaji.find((u) => u.id === z.device_id);
    return (
      z.title.toLowerCase().includes(pojam) ||
      z.details?.toLowerCase().includes(pojam) ||
      z.author_email?.toLowerCase().includes(pojam) ||
      lok?.name.toLowerCase().includes(pojam) ||
      ur?.name.toLowerCase().includes(pojam)
    );
  });

  const renderIkonaKategorije = (kat: KategorijaPromene) => {
    switch (kat) {
      case 'firewall':
        return <Shield className="w-4 h-4 text-red-400" />;
      case 'server':
        return <Server className="w-4 h-4 text-sky-400" />;
      case 'hardware':
        return <Wrench className="w-4 h-4 text-amber-400" />;
      default:
        return <Network className="w-4 h-4 text-emerald-400" />;
    }
  };

  return (
    <div className="space-y-5">
      {/* BRZI UNOS NOVE PROMENE */}
      <form
        onSubmit={handleObjavi}
        className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-mono font-bold text-emerald-400">
            + ZABELEŽI NOVU PROMENU NA MREŽI ILI SERVERU
          </span>
          <span className="text-[11px] text-zinc-500 font-mono">
            Autor: {userEmail}
          </span>
        </div>

        <div className="grid sm:grid-cols-4 gap-3">
          <div>
            <select
              value={kategorija}
              onChange={(e) => setKategorija(e.target.value as KategorijaPromene)}
              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
            >
              <option value="network">Mreža / VLAN</option>
              <option value="firewall">Firewall / VPN</option>
              <option value="server">Server / Servis</option>
              <option value="hardware">Hardver / Kablovi</option>
              <option value="maintenance">Održavanje / Backup</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <input
              type="text"
              required
              value={naslov}
              onChange={(e) => setNaslov(e.target.value)}
              placeholder="Šta je urađeno? (npr. Otvoren port 443 na FortiGate-u za ERP ili Zamenjen SFP na SW-02)"
              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-4 gap-3 items-center">
          <select
            value={lokacijaId}
            onChange={(e) => setLokacijaId(e.target.value)}
            className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-zinc-300"
          >
            <option value="">-- Lokacija (opciono) --</option>
            {lokacije.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.floor})
              </option>
            ))}
          </select>

          <select
            value={deviceId}
            onChange={(e) => setDeviceId(e.target.value)}
            className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-zinc-300"
          >
            <option value="">-- Taguj uređaj (opciono) --</option>
            {sviUredjaji.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.ormarNaziv})
              </option>
            ))}
          </select>

          <input
            type="text"
            value={detalji}
            onChange={(e) => setDetalji(e.target.value)}
            placeholder="Dodatni detalji / IP / tiket (opciono)..."
            className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs"
          />

          <button
            type="submit"
            disabled={slanjeUToku}
            className="flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-2 px-4 rounded-lg text-sm cursor-pointer"
          >
            {slanjeUToku ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Upisi promenu
          </button>
        </div>
      </form>

      {/* PRETRAGA DNEVNIKA */}
      <div className="flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={pretraga}
            onChange={(e) => setPretraga(e.target.value)}
            placeholder="Pretraži istoriju promena (uređaj, kolega, port, firewall)..."
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:border-emerald-500"
          />
        </div>
        <span className="text-xs font-mono text-zinc-500">
          Prikazano zapisa: {filtriraniZapisi.length}
        </span>
      </div>

      {/* TIMELINE / FEED PROMENA */}
      {ucitavanje ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-500" />
        </div>
      ) : filtriraniZapisi.length === 0 ? (
        <div className="text-center py-12 bg-zinc-900/40 border border-dashed border-zinc-800 rounded-xl text-sm text-zinc-500">
          Nema zabeleženih promena. Upisi prvu promenu iznad!
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtriraniZapisi.map((zapis) => {
            const lok = lokacije.find((l) => l.id === zapis.location_id);
            const ur = sviUredjaji.find((u) => u.id === zapis.device_id);
            const stil = stilKategorije[zapis.category] || stilKategorije.network;
            const datumTekst = new Date(zapis.created_at).toLocaleString('sr-RS', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            // Režim izmene direktno unutar kartice
            if (editId === zapis.id) {
              return (
                <form
                  key={zapis.id}
                  onSubmit={handleSacuvajIzmenu}
                  className="bg-zinc-900 border border-emerald-500/60 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-emerald-400">
                      IZMENA ZAPISA
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditId(null)}
                      className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid sm:grid-cols-4 gap-3">
                    <select
                      value={editKategorija}
                      onChange={(e) =>
                        setEditKategorija(e.target.value as KategorijaPromene)
                      }
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                    >
                      <option value="network">Mreža / VLAN</option>
                      <option value="firewall">Firewall / VPN</option>
                      <option value="server">Server / Servis</option>
                      <option value="hardware">Hardver / Kablovi</option>
                      <option value="maintenance">Održavanje / Backup</option>
                    </select>

                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        required
                        value={editNaslov}
                        onChange={(e) => setEditNaslov(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-4 gap-3 items-center">
                    <select
                      value={editLokacijaId}
                      onChange={(e) => setEditLokacijaId(e.target.value)}
                      className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-zinc-300"
                    >
                      <option value="">-- Bez lokacije --</option>
                      {lokacije.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name} ({l.floor})
                        </option>
                      ))}
                    </select>

                    <select
                      value={editDeviceId}
                      onChange={(e) => setEditDeviceId(e.target.value)}
                      className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-zinc-300"
                    >
                      <option value="">-- Bez uređaja --</option>
                      {sviUredjaji.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.ormarNaziv})
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      value={editDetalji}
                      onChange={(e) => setEditDetalji(e.target.value)}
                      placeholder="Dodatni detalji..."
                      className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs"
                    />

                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={cuvanjeIzmene}
                        className="flex-1 flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-2 px-3 rounded-lg text-xs cursor-pointer"
                      >
                        {cuvanjeIzmene ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        Sačuvaj
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditId(null)}
                        className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-300 cursor-pointer"
                      >
                        Otkaži
                      </button>
                    </div>
                  </div>
                </form>
              );
            }

            return (
              <div
                key={zapis.id}
                className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {renderIkonaKategorije(zapis.category)}
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded border ${stil.badge}`}
                    >
                      {stil.label}
                    </span>

                    {lok && (
                      <span className="flex items-center gap-1 text-[11px] font-mono bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded">
                        <MapPin className="w-3 h-3 text-emerald-400" />
                        {lok.name} ({lok.floor})
                      </span>
                    )}

                    {ur && (
                      <span className="text-[11px] font-mono bg-zinc-950 text-emerald-400 border border-zinc-700 px-2 py-0.5 rounded">
                        @{ur.name}
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-semibold text-white">{zapis.title}</p>

                  {zapis.details && (
                    <p className="text-xs text-zinc-400">{zapis.details}</p>
                  )}

                  <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-500 pt-1">
                    <Clock className="w-3 h-3" />
                    <span>{datumTekst}</span>
                    {zapis.author_email && (
                      <>
                        <span>•</span>
                        <span className="text-zinc-400">{zapis.author_email}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => pokreniIzmenu(zapis)}
                    title="Izmeni zapis"
                    className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleObrisi(zapis.id)}
                    title="Obriši zapis"
                    className="p-1.5 rounded bg-zinc-800 hover:bg-red-950 text-zinc-500 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
