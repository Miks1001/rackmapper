'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { Users, X, UserPlus, Loader2, CheckCircle2, ShieldCheck } from 'lucide-react';

interface TimModalProps {
  orgId: string;
  orgNaziv: string;
  onZatvori: () => void;
}

interface ClanTima {
  user_id: string;
  email: string;
  role: string;
}

export default function TimModal({ orgId, orgNaziv, onZatvori }: TimModalProps) {
  const [clanovi, setClanovi] = useState<ClanTima[]>([]);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [noviEmail, setNoviEmail] = useState('');
  const [dodavanje, setDodavanje] = useState(false);
  const [poruka, setPoruka] = useState<string | null>(null);
  const [greska, setGreska] = useState<string | null>(null);

  const ucitajClanove = useCallback(async () => {
    if (!orgId) return;
    setUcitavanje(true);
    const { data, error } = await supabase.rpc('dohvati_clanove_tima', {
      org_uuid: orgId,
    });
    if (!error && data) {
      setClanovi(data as ClanTima[]);
    }
    setUcitavanje(false);
  }, [orgId]);

  useEffect(() => {
    ucitajClanove();
  }, [ucitajClanove]);

  const handleDodajClana = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noviEmail.trim() || !orgId) return;

    setDodavanje(true);
    setPoruka(null);
    setGreska(null);

    const { data, error } = await supabase.rpc('dodaj_clana_tima', {
      ciljni_email: noviEmail.trim(),
      org_uuid: orgId,
    });

    setDodavanje(false);

    if (error) {
      setGreska(error.message);
      return;
    }

    setPoruka(String(data || 'Član tima je uspešno dodat!'));
    setNoviEmail('');
    ucitajClanove();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="bg-zinc-900 border border-zinc-700 rounded-xl max-w-md w-full p-5 text-white shadow-2xl">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-bold text-sm">IT Tim i Pristup</h3>
              <p className="text-[11px] text-zinc-400">{orgNaziv}</p>
            </div>
          </div>
          <button
            onClick={onZatvori}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleDodajClana} className="space-y-3 mb-5">
          <label className="block text-xs text-zinc-400">
            Dodaj kolegu u workspace (kolega mora prvo da kreira svoj nalog na sajtu):
          </label>
          <div className="flex gap-2">
            <input
              type="email"
              required
              value={noviEmail}
              onChange={(e) => setNoviEmail(e.target.value)}
              placeholder="kolega@firma.rs"
              className="flex-1 bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={dodavanje}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-3.5 py-2 rounded-lg text-sm font-medium cursor-pointer"
            >
              {dodavanje ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
              Dodaj
            </button>
          </div>

          {greska && (
            <p className="text-xs text-red-400 bg-red-950/50 border border-red-800 p-2 rounded">
              {greska}
            </p>
          )}
          {poruka && (
            <p className="flex items-center gap-1.5 text-xs text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              {poruka}
            </p>
          )}
        </form>

        <div>
          <h4 className="text-xs font-mono text-zinc-400 mb-2">
            ČLANOVI SA PRISTUPOM ({clanovi.length})
          </h4>
          {ucitavanje ? (
            <div className="py-4 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
            </div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {clanovi.map((c) => (
                <div
                  key={c.user_id}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs"
                >
                  <span className="font-medium text-zinc-200">{c.email}</span>
                  <span className="flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-emerald-400 uppercase">
                    <ShieldCheck className="w-3 h-3" />
                    {c.role}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
