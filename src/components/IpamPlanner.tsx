'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import {
  IpSubnet,
  IpAdresa,
  StatusIpAdrese,
  Lokacija,
  RackOrmar,
} from '@/types/mreza';
import {
  Plus,
  Trash2,
  Calculator,
  AlertTriangle,
  CheckCircle2,
  Network,
  X,
  Save,
  Loader2,
  Search,
} from 'lucide-react';

interface IpamPlannerProps {
  orgId: string;
  userEmail?: string;
  lokacije: Lokacija[];
  ormari: RackOrmar[];
}

// Pomoćne funkcije za IPv4 CIDR kalkulacije i detekciju konflikata
function ipUBroj(ip: string): number {
  const delovi = ip.split('.').map(Number);
  if (delovi.length !== 4 || delovi.some((d) => isNaN(d) || d < 0 || d > 255)) {
    return -1;
  }
  return ((delovi[0] << 24) >>> 0) + (delovi[1] << 16) + (delovi[2] << 8) + delovi[3];
}

function brojUIp(num: number): string {
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255,
  ].join('.');
}

function parsirajCidr(cidr: string) {
  const [ipDeo, prefiksDeo] = cidr.trim().split('/');
  const prefiks = parseInt(prefiksDeo, 10);
  const ipNum = ipUBroj(ipDeo);
  if (ipNum === -1 || isNaN(prefiks) || prefiks < 16 || prefiks > 30) {
    return null;
  }
  const maska = prefiks === 0 ? 0 : (~0 << (32 - prefiks)) >>> 0;
  const network = (ipNum & maska) >>> 0;
  const broadcast = (network | (~maska >>> 0)) >>> 0;
  const prviHost = network + 1;
  const poslednjiHost = broadcast - 1;
  const brojHostova = poslednjiHost - prviHost + 1;

  return {
    cidr: `${brojUIp(network)}/${prefiks}`,
    network,
    broadcast,
    networkIp: brojUIp(network),
    broadcastIp: brojUIp(broadcast),
    maskaIp: brojUIp(maska),
    prviHost,
    poslednjiHost,
    brojHostova,
  };
}

const bojeIpStatusa: Record<StatusIpAdrese, string> = {
  free: 'bg-zinc-900 border-zinc-700/80 text-zinc-400 hover:border-zinc-400',
  active: 'bg-emerald-950/90 border-emerald-500 text-emerald-300 shadow-[0_0_8px_rgba(16,185,129,0.25)]',
  reserved: 'bg-amber-950/90 border-amber-500 text-amber-300',
  dhcp: 'bg-blue-950/90 border-blue-500 text-blue-300',
};

export default function IpamPlanner({
  orgId,
  userEmail,
  lokacije,
  ormari,
}: IpamPlannerProps) {
  const [subneti, setSubneti] = useState<IpSubnet[]>([]);
  const [izabraniSubnetId, setIzabraniSubnetId] = useState<string>('');
  const [ipZapisi, setIpZapisi] = useState<IpAdresa[]>([]);
  const [ucitavanje, setUcitavanje] = useState(true);

  // Novi subnet forma
  const [prikaziNoviSubnet, setPrikaziNoviSubnet] = useState(false);
  const [noviCidr, setNoviCidr] = useState('10.10.20.0/24');
  const [noviNaziv, setNoviNaziv] = useState('');
  const [noviVlan, setNoviVlan] = useState('');
  const [noviGateway, setNoviGateway] = useState('10.10.20.1');
  const [novaLokacijaId, setNovaLokacijaId] = useState('');
  const [kreiranjeUToku, setKreiranjeUToku] = useState(false);

  // Panel za izmenu kliknute IP adrese
  const [aktivnaIp, setAktivnaIp] = useState<string | null>(null);
  const [ipStatus, setIpStatus] = useState<StatusIpAdrese>('active');
  const [ipHostname, setIpHostname] = useState('');
  const [ipMac, setIpMac] = useState('');
  const [ipOpis, setIpOpis] = useState('');
  const [ipDeviceId, setIpDeviceId] = useState('');
  const [ipPortId, setIpPortId] = useState('');
  const [cuvanjeIp, setCuvanjeIp] = useState(false);

  // Filter pretrage unutar subneta
  const [filterIp, setFilterIp] = useState('');

  const ucitajSubnete = useCallback(async () => {
    if (!orgId) return;
    setUcitavanje(true);
    const { data } = await supabase
      .from('ip_subnets')
      .select('*')
      .eq('organization_id', orgId)
      .order('vlan_id', { ascending: true });

    const lista = (data as IpSubnet[]) || [];
    setSubneti(lista);
    if (lista.length > 0 && !lista.some((s) => s.id === izabraniSubnetId)) {
      setIzabraniSubnetId(lista[0].id);
    }
    setUcitavanje(false);
  }, [orgId, izabraniSubnetId]);

  const ucitajIpAdrese = useCallback(async () => {
    if (!izabraniSubnetId) {
      setIpZapisi([]);
      return;
    }
    const { data } = await supabase
      .from('ip_addresses')
      .select('*')
      .eq('subnet_id', izabraniSubnetId);

    setIpZapisi((data as IpAdresa[]) || []);
  }, [izabraniSubnetId]);

  useEffect(() => {
    ucitajSubnete();
  }, [ucitajSubnete]);

  useEffect(() => {
    ucitajIpAdrese();
  }, [ucitajIpAdrese]);

  // CIDR kalkulator uživo dok korisnik kuca novi subnet
  const kalkulacija = parsirajCidr(noviCidr);
  const preklapajuciSubnet = kalkulacija
    ? subneti.find((s) => {
        const postojeci = parsirajCidr(s.cidr);
        if (!postojeci) return false;
        return (
          kalkulacija.network <= postojeci.broadcast &&
          kalkulacija.broadcast >= postojeci.network
        );
      })
    : undefined;

  const handleKreirajSubnet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kalkulacija || !noviNaziv.trim() || !orgId) return;

    if (preklapajuciSubnet) {
      const nastavi = window.confirm(
        `UPOZORENJE: Subnet ${kalkulacija.cidr} se preklapa sa postojećim subnetom "${preklapajuciSubnet.name} (${preklapajuciSubnet.cidr})"!\n\nDa li ipak želiš da ga sačuvaš?`
      );
      if (!nastavi) return;
    }

    setKreiranjeUToku(true);
    const { data: kreirani, error } = await supabase
      .from('ip_subnets')
      .insert({
        organization_id: orgId,
        location_id: novaLokacijaId || null,
        cidr: kalkulacija.cidr,
        vlan_id: noviVlan ? parseInt(noviVlan, 10) : null,
        name: noviNaziv.trim(),
        gateway: noviGateway.trim() || null,
      })
      .select()
      .single();

    if (error) {
      alert('Greška pri kreiranju subneta: ' + error.message);
      setKreiranjeUToku(false);
      return;
    }

    // Ako je unet Gateway, automatski ga upisujemo kao rezervisanu IP adresu
    if (noviGateway.trim()) {
      await supabase.from('ip_addresses').insert({
        subnet_id: kreirani.id,
        ip_address: noviGateway.trim(),
        status: 'reserved',
        hostname: 'GATEWAY',
        description: 'Default Gateway / Router',
        updated_by_email: userEmail || null,
      });
    }

    setKreiranjeUToku(false);
    setNoviNaziv('');
    setNoviVlan('');
    setPrikaziNoviSubnet(false);
    setIzabraniSubnetId(kreirani.id);
    ucitajSubnete();
  };

  const handleObrisiSubnet = async (subnet: IpSubnet) => {
    const potvrda = window.confirm(
      `Da li si siguran da želiš da obrišeš subnet "${subnet.name} (${subnet.cidr})" i sve njegove IP zapise?`
    );
    if (!potvrda) return;

    await supabase.from('ip_subnets').delete().eq('id', subnet.id);
    setIzabraniSubnetId('');
    ucitajSubnete();
  };

  // Otvaranje bočnog panela za izabranu IP kockicu
  const otvoriIpDetalje = (ipStr: string) => {
    setAktivnaIp(ipStr);
    const postojeci = ipZapisi.find((z) => z.ip_address === ipStr);
    if (postojeci) {
      setIpStatus(postojeci.status);
      setIpHostname(postojeci.hostname || '');
      setIpMac(postojeci.mac_address || '');
      setIpOpis(postojeci.description || '');
      setIpDeviceId(postojeci.device_id || '');
      setIpPortId(postojeci.port_id || '');
    } else {
      setIpStatus('active');
      setIpHostname('');
      setIpMac('');
      setIpOpis('');
      setIpDeviceId('');
      setIpPortId('');
    }
  };

  const handleSacuvajIp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aktivnaIp || !izabraniSubnetId) return;

    setCuvanjeIp(true);

    // Ako je status vraćen na 'free' i nema nikakvih podataka, brišemo zapis iz tabele da ostane čisto
    if (
      ipStatus === 'free' &&
      !ipHostname.trim() &&
      !ipMac.trim() &&
      !ipOpis.trim() &&
      !ipDeviceId
    ) {
      await supabase
        .from('ip_addresses')
        .delete()
        .eq('subnet_id', izabraniSubnetId)
        .eq('ip_address', aktivnaIp);
    } else {
      const { error } = await supabase.from('ip_addresses').upsert(
        {
          subnet_id: izabraniSubnetId,
          ip_address: aktivnaIp,
          status: ipStatus,
          hostname: ipHostname.trim() || null,
          mac_address: ipMac.trim() || null,
          description: ipOpis.trim() || null,
          device_id: ipDeviceId || null,
          port_id: ipPortId || null,
          updated_at: new Date().toISOString(),
          updated_by_email: userEmail || null,
        },
        { onConflict: 'subnet_id,ip_address' }
      );

      if (error) {
        alert('Greška pri čuvanju IP adrese: ' + error.message);
      }
    }

    setCuvanjeIp(false);
    setAktivnaIp(null);
    ucitajIpAdrese();
  };

  // Svi uređaji iz svih ormara radi povezivanja IP adrese sa fizičkim uređajem/portom
  const sviUredjaji = ormari.flatMap((o) =>
    (o.devices || []).map((d) => ({
      ...d,
      ormarNaziv: o.name,
      lokacijaNaziv: lokacije.find((l) => l.id === o.location_id)?.name || '',
    }))
  );

  const izabraniUredjajObj = sviUredjaji.find((u) => u.id === ipDeviceId);

  const trenutniSubnet = subneti.find((s) => s.id === izabraniSubnetId);
  const trenutniInfo = trenutniSubnet ? parsirajCidr(trenutniSubnet.cidr) : null;

  // Generišemo listu svih host IP adresa za izabrani subnet (maksimalno 1024 za /22)
  const listaHostova: string[] = [];
  if (trenutniInfo) {
    const limit = Math.min(trenutniInfo.brojHostova, 1024);
    for (let i = 0; i < limit; i++) {
      listaHostova.push(brojUIp(trenutniInfo.prviHost + i));
    }
  }

  const mapaIpZapisa = new Map<string, IpAdresa>();
  ipZapisi.forEach((z) => mapaIpZapisa.set(z.ip_address, z));

  const zauzetoCount = ipZapisi.filter((z) => z.status === 'active').length;
  const rezervisanoCount = ipZapisi.filter(
    (z) => z.status === 'reserved' || z.status === 'dhcp'
  ).length;
  const slobodnoCount = Math.max(
    0,
    listaHostova.length - zauzetoCount - rezervisanoCount
  );

  if (ucitavanje) {
    return (
      <div className="py-12 flex justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* KONTROLNA TRAKA ZA SUBNETE */}
      <div className="bg-zinc-900 p-4 rounded-xl border border-zinc-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Network className="w-5 h-5 text-emerald-400" />
            {subneti.length > 0 ? (
              <select
                value={izabraniSubnetId}
                onChange={(e) => setIzabraniSubnetId(e.target.value)}
                className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono font-medium"
              >
                {subneti.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.vlan_id ? `[VLAN ${s.vlan_id}] ` : ''}
                    {s.cidr} — {s.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-sm text-zinc-400">Nema kreiranih subneta</span>
            )}

            {trenutniSubnet && (
              <button
                onClick={() => handleObrisiSubnet(trenutniSubnet)}
                title="Obriši ovaj subnet"
                className="p-2 rounded-lg bg-zinc-800 hover:bg-red-950 text-zinc-400 hover:text-red-400 border border-zinc-700 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={() => setPrikaziNoviSubnet(!prikaziNoviSubnet)}
              className="flex items-center gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-medium px-3.5 py-2 rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Novi Subnet / VLAN
            </button>
          </div>

          {trenutniSubnet && (
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={filterIp}
                onChange={(e) => setFilterIp(e.target.value)}
                placeholder="Filtriraj IP, hostname, MAC..."
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}
        </div>

        {/* FORMA ZA DODAVANJE NOVOG SUBNETA + UŽIVO CIDR KALKULATOR */}
        {prikaziNoviSubnet && (
          <form
            onSubmit={handleKreirajSubnet}
            className="pt-3 border-t border-zinc-800 space-y-3"
          >
            <div className="grid sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  CIDR Mreža (npr. 10.10.20.0/24)
                </label>
                <input
                  type="text"
                  required
                  value={noviCidr}
                  onChange={(e) => {
                    setNoviCidr(e.target.value);
                    const info = parsirajCidr(e.target.value);
                    if (info) setNoviGateway(brojUIp(info.prviHost));
                  }}
                  placeholder="192.168.10.0/24"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Namena / Naziv VLAN-a
                </label>
                <input
                  type="text"
                  required
                  value={noviNaziv}
                  onChange={(e) => setNoviNaziv(e.target.value)}
                  placeholder="npr. Kamere / Serveri / Wi-Fi"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">VLAN ID</label>
                <input
                  type="number"
                  value={noviVlan}
                  onChange={(e) => setNoviVlan(e.target.value)}
                  placeholder="npr. 20"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Gateway IP</label>
                <input
                  type="text"
                  value={noviGateway}
                  onChange={(e) => setNoviGateway(e.target.value)}
                  placeholder="10.10.20.1"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Lokacija (opciono)
                </label>
                <select
                  value={novaLokacijaId}
                  onChange={(e) => setNovaLokacijaId(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="">Sve lokacije</option>
                  {lokacije.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.floor})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Prikaz CIDR kalkulatora i provera konflikta */}
            {kalkulacija ? (
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono">
                <div className="flex flex-wrap items-center gap-3 text-zinc-300">
                  <span className="flex items-center gap-1 text-emerald-400">
                    <Calculator className="w-3.5 h-3.5" /> CIDR Info:
                  </span>
                  <span>Maska: {kalkulacija.maskaIp}</span>
                  <span>•</span>
                  <span>
                    Opseg: {brojUIp(kalkulacija.prviHost)} –{' '}
                    {brojUIp(kalkulacija.poslednjiHost)}
                  </span>
                  <span>•</span>
                  <span>Hostova: {kalkulacija.brojHostova}</span>
                </div>

                {preklapajuciSubnet ? (
                  <span className="flex items-center gap-1 text-amber-400">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Konflikt sa: {preklapajuciSubnet.cidr} ({preklapajuciSubnet.name})
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Nema preklapanja
                  </span>
                )}
              </div>
            ) : (
              <p className="text-xs text-red-400">
                Unesi validan CIDR format (npr. 10.10.20.0/24, prefiks od /16 do /30).
              </p>
            )}

            <button
              type="submit"
              disabled={!kalkulacija || kreiranjeUToku}
              className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium py-2 px-4 rounded-lg text-sm cursor-pointer"
            >
              {kreiranjeUToku ? 'Kreiranje...' : 'Sačuvaj Subnet'}
            </button>
          </form>
        )}
      </div>

      {/* VIZUELNA MREŽA IP ADRESA */}
      {trenutniSubnet && trenutniInfo ? (
        <div className="bg-zinc-900/50 border-2 border-zinc-800 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-white">
                {trenutniSubnet.cidr} — {trenutniSubnet.name}
              </span>
              {trenutniSubnet.vlan_id && (
                <span className="text-xs font-mono bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded">
                  VLAN {trenutniSubnet.vlan_id}
                </span>
              )}
              {trenutniSubnet.gateway && (
                <span className="text-xs font-mono text-zinc-400 bg-zinc-800 px-2 py-0.5 rounded">
                  GW: {trenutniSubnet.gateway}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                Zauzeto: {zauzetoCount}
              </span>
              <span className="flex items-center gap-1.5 text-amber-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" />
                Rezervisano/DHCP: {rezervisanoCount}
              </span>
              <span className="flex items-center gap-1.5 text-zinc-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-zinc-700" />
                Slobodno: {slobodnoCount}
              </span>
            </div>
          </div>

          {/* Kockice svih IP adresa */}
          <div className="grid grid-cols-4 sm:grid-cols-8 md:grid-cols-12 lg:grid-cols-16 gap-1.5">
            {listaHostova.map((ipStr) => {
              const zapis = mapaIpZapisa.get(ipStr);
              const status: StatusIpAdrese = zapis?.status || 'free';
              const zadnjiOktet = '.' + ipStr.split('.')[3];

              // Ako korisnik pretražuje, zatamnjujemo one koje ne odgovaraju
              const pojam = filterIp.trim().toLowerCase();
              const jePogodak =
                !pojam ||
                ipStr.includes(pojam) ||
                zapis?.hostname?.toLowerCase().includes(pojam) ||
                zapis?.mac_address?.toLowerCase().includes(pojam) ||
                zapis?.description?.toLowerCase().includes(pojam);

              return (
                <button
                  key={ipStr}
                  type="button"
                  onClick={() => otvoriIpDetalje(ipStr)}
                  title={`${ipStr}${zapis?.hostname ? ` | ${zapis.hostname}` : ''}${
                    zapis?.description ? ` | ${zapis.description}` : ''
                  }`}
                  className={`p-1.5 rounded border text-left transition-all cursor-pointer flex flex-col justify-between h-12 ${
                    bojeIpStatusa[status]
                  } ${!jePogodak ? 'opacity-20' : ''}`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[11px] font-mono font-bold leading-none">
                      {zadnjiOktet}
                    </span>
                    {zapis?.port_id && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-sky-400"
                        title="Povezano sa portom u RackMapperu"
                      />
                    )}
                  </div>
                  <span className="text-[9px] truncate w-full opacity-90 leading-tight">
                    {zapis?.hostname || (status === 'free' ? 'slobodno' : status)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="text-center py-16 bg-zinc-900/40 border border-dashed border-zinc-800 rounded-xl">
          <p className="text-zinc-400 text-sm mb-3">
            Još nemaš kreiran nijedan IP Subnet / VLAN opseg.
          </p>
          <button
            onClick={() => setPrikaziNoviSubnet(true)}
            className="bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium px-4 py-2 rounded-lg cursor-pointer"
          >
            + Kreiraj prvi Subnet (npr. 10.10.20.0/24)
          </button>
        </div>
      )}

      {/* BOČNI PANEL ZA IZMENU IP ADRESE I POVEZIVANJE SA SWITCH PORTOM */}
      {aktivnaIp && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-zinc-900 border-l border-zinc-800 h-full overflow-y-auto p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-zinc-800">
              <div>
                <span className="text-xs font-mono text-emerald-400">
                  {trenutniSubnet?.name}
                </span>
                <h2 className="text-lg font-bold font-mono">{aktivnaIp}</h2>
              </div>
              <button
                onClick={() => setAktivnaIp(null)}
                className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSacuvajIp} className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Status IP adrese</label>
                <select
                  value={ipStatus}
                  onChange={(e) => setIpStatus(e.target.value as StatusIpAdrese)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="free">Slobodna (Oslobodi IP)</option>
                  <option value="active">Zauzeta / Statička IP (Zelena)</option>
                  <option value="reserved">Rezervisana / Gateway / Server (Žuta)</option>
                  <option value="dhcp">DHCP Pool (Plava)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Hostname / Naziv uređaja
                </label>
                <input
                  type="text"
                  value={ipHostname}
                  onChange={(e) => setIpHostname(e.target.value)}
                  placeholder="npr. CAM-ULAZ-01 ili SRV-ERP"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  MAC Adresa (opciono)
                </label>
                <input
                  type="text"
                  value={ipMac}
                  onChange={(e) => setIpMac(e.target.value)}
                  placeholder="npr. 00:1A:2B:3C:4D:5E"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono"
                />
              </div>

              {/* Povezivanje sa uređajem i portom iz RackMappera */}
              <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 space-y-3">
                <span className="block text-xs font-mono text-emerald-400">
                  Poveži sa fizičkom opremom iz RackMappera:
                </span>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    Uređaj u ormaru
                  </label>
                  <select
                    value={ipDeviceId}
                    onChange={(e) => {
                      setIpDeviceId(e.target.value);
                      setIpPortId('');
                    }}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">-- Nije povezano --</option>
                    {sviUredjaji.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.lokacijaNaziv} / {u.ormarNaziv} → {u.name}
                      </option>
                    ))}
                  </select>
                </div>

                {izabraniUredjajObj && (izabraniUredjajObj.ports?.length || 0) > 0 && (
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">
                      Port na uređaju {izabraniUredjajObj.name}
                    </label>
                    <select
                      value={ipPortId}
                      onChange={(e) => setIpPortId(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono"
                    >
                      <option value="">-- Izaberi port --</option>
                      {[...(izabraniUredjajObj.ports || [])]
                        .sort((a, b) => a.port_number - b.port_number)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.port_label}
                            {p.endpoint_label ? ` (${p.endpoint_label})` : ''}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Namena / Napomena
                </label>
                <textarea
                  rows={3}
                  value={ipOpis}
                  onChange={(e) => setIpOpis(e.target.value)}
                  placeholder="npr. Hikvision kamera na rampi, PoE port..."
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={cuvanjeIp}
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium py-2.5 px-4 rounded-lg cursor-pointer"
              >
                {cuvanjeIp ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Sačuvaj IP zapis
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
