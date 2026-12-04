'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { RackOrmar, Uredjaj, Port, TipUredjaja } from '@/types/mreza';
import SwitchUredjaj from '@/components/SwitchUredjaj';
import PortPanel from '@/components/PortPanel';
import QrNalepnica from '@/components/QrNalepnica';
import ConfigImport from '@/components/ConfigImport';
import {
  Server,
  Plus,
  Search,
  LogOut,
  Building2,
  Loader2,
  Layers,
  QrCode,
  FileCode2,
  Download,
} from 'lucide-react';
import { User } from '@supabase/supabase-js';

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [ucitavanje, setUcitavanje] = useState(true);

  // Stanja za login/registraciju
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [imeFirme, setImeFirme] = useState('');
  const [jeRegistracija, setJeRegistracija] = useState(false);
  const [authGreska, setAuthGreska] = useState<string | null>(null);

  // Podaci iz baze
  const [orgId, setOrgId] = useState<string>('');
  const [orgNaziv, setOrgNaziv] = useState<string>('');
  const [locationId, setLocationId] = useState<string>('');
  const [ormari, setOrmari] = useState<RackOrmar[]>([]);
  const [izabraniOrmarId, setIzabraniOrmarId] = useState<string>('');

  // Izabrani port za desni panel, QR modal i Config Import modal
  const [izabraniPort, setIzabraniPort] = useState<Port | null>(null);
  const [prikaziQr, setPrikaziQr] = useState(false);
  const [prikaziConfigImport, setPrikaziConfigImport] = useState(false);

  // Pretraga
  const [pretraga, setPretraga] = useState('');

  // Modal za dodavanje novog uređaja (Switch / Patch Panel)
  const [prikaziNoviUredjaj, setPrikaziNoviUredjaj] = useState(false);
  const [nazivUredjaja, setNazivUredjaja] = useState('');
  const [modelUredjaja, setModelUredjaja] = useState('');
  const [tipUredjaja, setTipUredjaja] = useState<TipUredjaja>('switch');
  const [pozicijaU, setPozicijaU] = useState(42);
  const [brojPortova, setBrojPortova] = useState(24);
  const [dodavanjeUToku, setDodavanjeUToku] = useState(false);

  // Provera sesije korisnika
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setUcitavanje(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Učitavanje organizacije, lokacije, ormara, uređaja i portova
  const ucitajPodatke = useCallback(async () => {
    if (!user) return;

    const { data: orgs } = await supabase
      .from('organizations')
      .select('id, name')
      .limit(1)
      .single();

    if (!orgs) return;
    setOrgId(orgs.id);
    setOrgNaziv(orgs.name);

    const { data: lokacija } = await supabase
      .from('locations')
      .select('id')
      .eq('organization_id', orgs.id)
      .limit(1)
      .single();

    if (!lokacija) return;
    setLocationId(lokacija.id);

    const { data: listaOrmara } = await supabase
      .from('racks')
      .select(`
        id,
        location_id,
        name,
        total_units,
        qr_code_token,
        devices (
          id,
          rack_id,
          name,
          model,
          device_type,
          u_position,
          u_height,
          port_count,
          ports (*)
        )
      `)
      .eq('location_id', lokacija.id)
      .order('created_at', { ascending: true });

    if (listaOrmara) {
      setOrmari(listaOrmara as unknown as RackOrmar[]);

      const params = new URLSearchParams(window.location.search);
      const qrTokenIzUrla = params.get('qr');

      if (qrTokenIzUrla) {
        const pogodjenOrmar = listaOrmara.find(
          (o) => o.qr_code_token === qrTokenIzUrla
        );
        if (pogodjenOrmar) {
          setIzabraniOrmarId(pogodjenOrmar.id);
        }
      } else if (listaOrmara.length > 0 && !izabraniOrmarId) {
        setIzabraniOrmarId(listaOrmara[0].id);
      }
    }
  }, [user, izabraniOrmarId]);

  useEffect(() => {
    if (user) {
      ucitajPodatke();
    }
  }, [user, ucitajPodatke]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthGreska(null);

    if (jeRegistracija) {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { company_name: imeFirme || 'Moja IT Firma' },
        },
      });
      if (error) setAuthGreska(error.message);
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) setAuthGreska(error.message);
    }
  };

  const handleKreirajOrmar = async () => {
    if (!user) return;

    const naziv = prompt('Unesi naziv novog Rack ormara (npr. RACK-01):', 'RACK-01');
    if (!naziv) return;

    let trenutniLocationId = locationId;

    if (!trenutniLocationId) {
      const { data: noviLokId, error: rpcError } = await supabase.rpc(
        'kreiraj_pocetni_workspace',
        { naziv_firme: 'Moj IT Workspace' }
      );

      if (rpcError) {
        alert('Greška pri kreiranju workspace-a: ' + rpcError.message);
        return;
      }
      trenutniLocationId = noviLokId;
      setLocationId(noviLokId);
    }

    const { data, error } = await supabase
      .from('racks')
      .insert({
        location_id: trenutniLocationId,
        name: naziv.trim(),
        total_units: 42,
      })
      .select()
      .single();

    if (error) {
      alert('Greška pri kreiranju ormara: ' + error.message);
      return;
    }

    setIzabraniOrmarId(data.id);
    ucitajPodatke();
  };

  const handleDodajUredjaj = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!izabraniOrmarId || !nazivUredjaja.trim()) return;

    setDodavanjeUToku(true);
    const { error } = await supabase.from('devices').insert({
      rack_id: izabraniOrmarId,
      name: nazivUredjaja.trim(),
      model: modelUredjaja.trim() || null,
      device_type: tipUredjaja,
      u_position: pozicijaU,
      port_count: brojPortova,
    });

    setDodavanjeUToku(false);

    if (error) {
      alert('Greška pri dodavanju uređaja: ' + error.message);
      return;
    }

    setNazivUredjaja('');
    setModelUredjaja('');
    setPrikaziNoviUredjaj(false);
    ucitajPodatke();
  };

  // Izvoz kompletne tabele portova izabranog ormara u CSV fajl (Excel)
  const handleIzveziCsv = () => {
    if (!trenutniOrmar || !trenutniOrmar.devices) return;

    // Mapa svih portova po ID-ju radi lakog pronalaska povezanog Patch Panel porta
    const mapaPortova = new Map<string, { uredjajNaziv: string; portLabel: string }>();
    trenutniOrmar.devices.forEach((ur) => {
      ur.ports?.forEach((p) => {
        mapaPortova.set(p.id, { uredjajNaziv: ur.name, portLabel: p.port_label });
      });
    });

    const zaglavlje = [
      'Ormar',
      'U Pozicija',
      'Uredjaj',
      'Tip',
      'Port Br.',
      'Oznaka Porta',
      'Status',
      'VLAN',
      'Povezan Sa (Patch Panel/Switch)',
      'Krajnja Tacka / Uticnica',
      'MAC Adresa',
      'Napomena',
    ];

    const redovi: string[][] = [];

    const sortirano = [...trenutniOrmar.devices].sort(
      (a, b) => b.u_position - a.u_position
    );

    sortirano.forEach((ur) => {
      const portovi = [...(ur.ports || [])].sort(
        (a, b) => a.port_number - b.port_number
      );
      portovi.forEach((p) => {
        const povezan = p.connected_port_id
          ? mapaPortova.get(p.connected_port_id)
          : null;
        const povezanTekst = povezan
          ? `${povezan.uredjajNaziv} -> ${povezan.portLabel}`
          : '';

        redovi.push([
          trenutniOrmar.name,
          `U${ur.u_position}`,
          ur.name,
          ur.device_type,
          String(p.port_number),
          p.port_label,
          p.status,
          p.vlan_id ? String(p.vlan_id) : '',
          povezanTekst,
          p.endpoint_label || '',
          p.mac_address || '',
          p.notes || '',
        ]);
      });
    });

    const csvSadrzaj =
      '\uFEFF' +
      [zaglavlje, ...redovi]
        .map((red) =>
          red.map((polje) => `"${String(polje).replace(/"/g, '""')}"`).join(';')
        )
        .join('\n');

    const blob = new Blob([csvSadrzaj], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${trenutniOrmar.name}_dokumentacija.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (ucitavanje) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-white">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4 text-white">
        <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-xl p-6 shadow-2xl">
          <div className="flex items-center gap-2 mb-6">
            <Server className="w-7 h-7 text-emerald-500" />
            <h1 className="text-xl font-bold tracking-tight">RackMapper</h1>
          </div>

          <h2 className="text-lg font-semibold mb-4">
            {jeRegistracija ? 'Kreiraj nalog za firmu' : 'Prijava u sistem'}
          </h2>

          <form onSubmit={handleAuth} className="space-y-4">
            {jeRegistracija && (
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Naziv firme / IT tima
                </label>
                <input
                  type="text"
                  required
                  value={imeFirme}
                  onChange={(e) => setImeFirme(e.target.value)}
                  placeholder="npr. Moj IT Servis d.o.o."
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@firma.rs"
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Lozinka</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 karaktera"
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            {authGreska && (
              <p className="text-xs text-red-400 bg-red-950/50 border border-red-800 p-2 rounded">
                {authGreska}
              </p>
            )}

            <button
              type="submit"
              className="w-full bg-emerald-600 hover:bg-emerald-500 font-medium py-2.5 rounded-lg transition-colors cursor-pointer"
            >
              {jeRegistracija ? 'Registruj se' : 'Prijavi se'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => setJeRegistracija(!jeRegistracija)}
            className="w-full text-center text-xs text-zinc-400 hover:text-white mt-4 cursor-pointer"
          >
            {jeRegistracija
              ? 'Već imaš nalog? Prijavi se'
              : 'Nemaš nalog? Registruj firmu besplatno'}
          </button>
        </div>
      </div>
    );
  }

  const trenutniOrmar = ormari.find((o) => o.id === izabraniOrmarId);
  const sortiraniUredjaji = [...(trenutniOrmar?.devices || [])].sort(
    (a, b) => b.u_position - a.u_position
  );

  // Filtriranje portova ako korisnik kuca u pretragu
  const rezultatiPretrage: { uredjaj: Uredjaj; port: Port }[] = [];
  if (pretraga.trim().length > 0 && trenutniOrmar?.devices) {
    const pojam = pretraga.toLowerCase();
    trenutniOrmar.devices.forEach((ur) => {
      ur.ports?.forEach((p) => {
        const pogodak =
          p.endpoint_label?.toLowerCase().includes(pojam) ||
          p.mac_address?.toLowerCase().includes(pojam) ||
          p.notes?.toLowerCase().includes(pojam) ||
          String(p.vlan_id || '').includes(pojam);
        if (pogodak) {
          rezultatiPretrage.push({ uredjaj: ur, port: p });
        }
      });
    });
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      {/* GORNJA NAVIGACIJA */}
      <header className="border-b border-zinc-800 bg-zinc-900/80 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Server className="w-6 h-6 text-emerald-500" />
            <span className="font-bold tracking-tight">RackMapper</span>
            <span className="hidden sm:flex items-center gap-1 text-xs bg-zinc-800 text-zinc-300 px-2.5 py-1 rounded-full">
              <Building2 className="w-3.5 h-3.5 text-emerald-400" />
              {orgNaziv}
            </span>
          </div>

          <button
            onClick={() => supabase.auth.signOut()}
            className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 px-3 py-1.5 rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Odjavi se
          </button>
        </div>
      </header>

      {/* GLAVNI SADRŽAJ */}
      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* KONTROLNA TRAKA */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900 p-4 rounded-xl border border-zinc-800">
          <div className="flex flex-wrap items-center gap-2">
            <Layers className="w-5 h-5 text-emerald-400" />
            {ormari.length > 0 ? (
              <select
                value={izabraniOrmarId}
                onChange={(e) => setIzabraniOrmarId(e.target.value)}
                className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-medium"
              >
                {ormari.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.total_units}U)
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-sm text-zinc-400">Nema kreiranih ormara</span>
            )}

            <button
              onClick={handleKreirajOrmar}
              className="flex items-center gap-1 text-xs bg-zinc-800 hover:bg-zinc-700 px-3 py-2 rounded-lg border border-zinc-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Novi ormar
            </button>
          </div>

          {/* Pretraga */}
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={pretraga}
              onChange={(e) => setPretraga(e.target.value)}
              placeholder="Pretraži utičnicu, VLAN, MAC..."
              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          {trenutniOrmar && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleIzveziCsv}
                className="flex items-center gap-1.5 text-sm bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium px-3 py-2 rounded-lg border border-zinc-700 cursor-pointer"
                title="Preuzmi Excel/CSV tabelu svih portova ovog ormara"
              >
                <Download className="w-4 h-4 text-emerald-400" /> CSV
              </button>

              <button
                onClick={() => setPrikaziConfigImport(true)}
                className="flex items-center gap-1.5 text-sm bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium px-3 py-2 rounded-lg border border-zinc-700 cursor-pointer"
              >
                <FileCode2 className="w-4 h-4 text-emerald-400" /> Uvezi Config
              </button>

              <button
                onClick={() => setPrikaziNoviUredjaj(!prikaziNoviUredjaj)}
                className="flex items-center gap-1.5 text-sm bg-emerald-600 hover:bg-emerald-500 font-medium px-4 py-2 rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Dodaj uređaj
              </button>
            </div>
          )}
        </div>

        {/* REZULTATI PRETRAGE */}
        {pretraga.trim().length > 0 && (
          <div className="bg-zinc-900 border border-emerald-500/40 rounded-xl p-4">
            <h3 className="text-xs font-mono text-emerald-400 mb-2">
              REZULTATI PRETRAGE ({rezultatiPretrage.length})
            </h3>
            {rezultatiPretrage.length === 0 ? (
              <p className="text-xs text-zinc-400">Nema pronađenih portova.</p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {rezultatiPretrage.map(({ uredjaj, port }) => (
                  <button
                    key={port.id}
                    onClick={() => setIzabraniPort(port)}
                    className="text-left p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-emerald-500 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-bold text-emerald-400">
                      {uredjaj.name} → {port.port_label}
                    </div>
                    <div className="text-xs text-zinc-300 truncate">
                      {port.endpoint_label || 'Bez oznake utičnice'}
                    </div>
                    {port.vlan_id && (
                      <span className="text-[10px] font-mono text-zinc-500">
                        VLAN {port.vlan_id}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* FORMA ZA DODAVANJE NOVOG UREĐAJA */}
        {prikaziNoviUredjaj && (
          <form
            onSubmit={handleDodajUredjaj}
            className="bg-zinc-900 border border-zinc-700 rounded-xl p-4 grid sm:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Tip</label>
              <select
                value={tipUredjaja}
                onChange={(e) => setTipUredjaja(e.target.value as TipUredjaja)}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
              >
                <option value="switch">Switch</option>
                <option value="patch_panel">Patch Panel</option>
                <option value="router">Router</option>
                <option value="firewall">Firewall</option>
                <option value="ups">UPS</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Naziv uređaja</label>
              <input
                type="text"
                required
                value={nazivUredjaja}
                onChange={(e) => setNazivUredjaja(e.target.value)}
                placeholder="npr. PP-01 ili SW-CORE"
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Model (opciono)</label>
              <input
                type="text"
                value={modelUredjaja}
                onChange={(e) => setModelUredjaja(e.target.value)}
                placeholder="npr. Cat6 24-Port"
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">U pozicija</label>
                <input
                  type="number"
                  min={1}
                  max={48}
                  value={pozicijaU}
                  onChange={(e) => setPozicijaU(Number(e.target.value))}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Portova</label>
                <select
                  value={brojPortova}
                  onChange={(e) => setBrojPortova(Number(e.target.value))}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-2 text-sm font-mono"
                >
                  <option value={0}>0</option>
                  <option value={8}>8</option>
                  <option value={16}>16</option>
                  <option value={24}>24</option>
                  <option value={48}>48</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={dodavanjeUToku}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-2 px-4 rounded-lg text-sm cursor-pointer"
            >
              {dodavanjeUToku ? 'Dodavanje...' : 'Sačuvaj uređaj'}
            </button>
          </form>
        )}

        {/* VIZUELNI PRIKAZ RACK ORMARA SA UREĐAJIMA */}
        {trenutniOrmar ? (
          <div className="bg-zinc-900/50 border-2 border-zinc-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2">
              <span className="font-mono text-sm font-bold text-zinc-300">
                ORMAR: {trenutniOrmar.name}
              </span>
              <button
                onClick={() => setPrikaziQr(true)}
                className="flex items-center gap-1.5 font-mono text-xs bg-zinc-800 hover:bg-zinc-700 text-emerald-400 px-3 py-1.5 rounded-lg border border-zinc-700 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                QR Nalepnica ({trenutniOrmar.qr_code_token})
              </button>
            </div>

            {sortiraniUredjaji.length > 0 ? (
              <div className="space-y-3">
                {sortiraniUredjaji.map((uredjaj) => (
                  <SwitchUredjaj
                    key={uredjaj.id}
                    uredjaj={uredjaj}
                    izabraniPortId={izabraniPort?.id}
                    onKlikNaPort={(port: Port) => setIzabraniPort(port)}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-zinc-500 text-sm">
                Ormar je prazan. Klikni na <strong>&quot;+ Dodaj uređaj&quot;</strong> da ubaciš prvi Switch ili Patch Panel.
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-16 bg-zinc-900/40 border border-dashed border-zinc-800 rounded-xl">
            <p className="text-zinc-400 text-sm mb-3">
              Još uvek nemaš nijedan Rack ormar u ovoj lokaciji.
            </p>
            <button
              onClick={handleKreirajOrmar}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium px-4 py-2 rounded-lg cursor-pointer"
            >
              + Kreiraj prvi Rack ormar
            </button>
          </div>
        )}
      </main>

      {/* BOČNI PANEL ZA IZMENU IZABRANOG PORTA */}
      {trenutniOrmar && (
        <PortPanel
          port={izabraniPort}
          orgId={orgId}
          rackId={trenutniOrmar.id}
          sviUredjaji={sortiraniUredjaji}
          onZatvori={() => setIzabraniPort(null)}
          onSacuvano={() => {
            ucitajPodatke();
          }}
        />
      )}

      {/* MODAL ZA QR NALEPNICU */}
      {trenutniOrmar && prikaziQr && (
        <QrNalepnica
          ormar={trenutniOrmar}
          onZatvori={() => setPrikaziQr(false)}
        />
      )}

      {/* MODAL ZA UVOZ CISCO KONFIGURACIJE */}
      {trenutniOrmar && prikaziConfigImport && (
        <ConfigImport
          uredjaji={sortiraniUredjaji}
          onZatvori={() => setPrikaziConfigImport(false)}
          onUvezeno={ucitajPodatke}
        />
      )}
    </div>
  );
}
