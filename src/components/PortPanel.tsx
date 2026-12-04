'use client';

import React, { useState, useEffect } from 'react';
import { Port, StatusPorta, Uredjaj } from '@/types/mreza';
import { supabase } from '@/lib/supabase';
import { X, Save, Camera, Trash2, Loader2, CheckCircle2, Cable } from 'lucide-react';

interface PortPanelProps {
  port: Port | null;
  orgId: string;
  rackId: string;
  sviUredjaji: Uredjaj[];
  onZatvori: () => void;
  onSacuvano: () => void;
}

export default function PortPanel({
  port,
  orgId,
  rackId,
  sviUredjaji,
  onZatvori,
  onSacuvano,
}: PortPanelProps) {
  const [status, setStatus] = useState<StatusPorta>('free');
  const [portLabel, setPortLabel] = useState('');
  const [vlanId, setVlanId] = useState('');
  const [endpointLabel, setEndpointLabel] = useState('');
  const [macAddress, setMacAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [connectedPortId, setConnectedPortId] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [prikazSlike, setPrikazSlike] = useState<string | null>(null);

  const [cuvanje, setCuvanje] = useState(false);
  const [uploadSlike, setUploadSlike] = useState(false);
  const [poruka, setPoruka] = useState<string | null>(null);

  useEffect(() => {
    if (!port) return;
    setStatus(port.status);
    setPortLabel(port.port_label || '');
    setVlanId(port.vlan_id ? String(port.vlan_id) : '');
    setEndpointLabel(port.endpoint_label || '');
    setMacAddress(port.mac_address || '');
    setNotes(port.notes || '');
    setConnectedPortId(port.connected_port_id || '');
    setPhotoUrl(port.photo_url || null);
    setPoruka(null);

    if (port.photo_url) {
      supabase.storage
        .from('port-photos')
        .createSignedUrl(port.photo_url, 3600)
        .then(({ data }) => {
          setPrikazSlike(data?.signedUrl || null);
        });
    } else {
      setPrikazSlike(null);
    }
  }, [port]);

  if (!port) return null;

  // Pronalazimo sve ostale uređaje u istom ormaru koji imaju portove
  const ostaliUredjaji = sviUredjaji.filter(
    (u) => u.id !== port.device_id && (u.ports?.length || 0) > 0
  );

  // Pronalazimo naziv povezanog porta ako postoji
  let povezaniOpis: string | null = null;
  if (connectedPortId) {
    for (const ur of sviUredjaji) {
      const nadjeni = ur.ports?.find((p) => p.id === connectedPortId);
      if (nadjeni) {
        povezaniOpis = `${ur.name} → ${nadjeni.port_label}${
          nadjeni.endpoint_label ? ` (${nadjeni.endpoint_label})` : ''
        }`;
        break;
      }
    }
  }

  const handleSlikaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fajl = e.target.files?.[0];
    if (!fajl) return;

    setUploadSlike(true);
    try {
      const ekstenzija = fajl.name.split('.').pop() || 'jpg';
      const putanja = `${orgId}/${rackId}/${port.id}.${ekstenzija}`;

      const { error: uploadGreska } = await supabase.storage
        .from('port-photos')
        .upload(putanja, fajl, { upsert: true });

      if (uploadGreska) throw uploadGreska;

      setPhotoUrl(putanja);

      const { data } = await supabase.storage
        .from('port-photos')
        .createSignedUrl(putanja, 3600);

      setPrikazSlike(data?.signedUrl || null);
    } catch (err: unknown) {
      alert('Greška pri slanju slike: ' + (err as Error).message);
    } finally {
      setUploadSlike(false);
    }
  };

  const handleObrisiSliku = async () => {
    if (!photoUrl) return;
    await supabase.storage.from('port-photos').remove([photoUrl]);
    setPhotoUrl(null);
    setPrikazSlike(null);
  };

  const handleSacuvaj = async (e: React.FormEvent) => {
    e.preventDefault();
    setCuvanje(true);
    setPoruka(null);

    const noviConnectedId = connectedPortId || null;
    const stariConnectedId = port.connected_port_id || null;

    // 1. Ako je postojala stara veza i promenjena je, raskidamo je na drugoj strani
    if (stariConnectedId && stariConnectedId !== noviConnectedId) {
      await supabase
        .from('ports')
        .update({ connected_port_id: null })
        .eq('id', stariConnectedId);
    }

    // 2. Ako je izabran novi ciljni port (npr. na Patch Panelu), povezujemo ga nazad ka ovom portu
    if (noviConnectedId) {
      await supabase
        .from('ports')
        .update({
          connected_port_id: port.id,
          status: status === 'free' ? 'active' : status,
        })
        .eq('id', noviConnectedId);
    }

    // 3. Čuvamo izmene na trenutnom portu
    const podaciZaUpis = {
      status: noviConnectedId && status === 'free' ? 'active' : status,
      port_label: portLabel.trim() || `Port ${port.port_number}`,
      vlan_id: vlanId ? parseInt(vlanId, 10) : null,
      endpoint_label: endpointLabel.trim() || null,
      mac_address: macAddress.trim() || null,
      notes: notes.trim() || null,
      connected_port_id: noviConnectedId,
      photo_url: photoUrl,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('ports')
      .update(podaciZaUpis)
      .eq('id', port.id);

    setCuvanje(false);

    if (error) {
      alert('Greška pri čuvanju: ' + error.message);
      return;
    }

    setPoruka('Sačuvano!');
    onSacuvano();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-md bg-zinc-900 border-l border-zinc-800 h-full overflow-y-auto p-5 text-white shadow-2xl">
        {/* Zaglavlje panela */}
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-zinc-800">
          <div>
            <span className="text-xs font-mono text-emerald-400">
              PORT #{port.port_number}
            </span>
            <h2 className="text-lg font-bold">{portLabel}</h2>
          </div>
          <button
            onClick={onZatvori}
            className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Prikaz End-to-End putanje ako je povezan */}
        {povezaniOpis && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/40 flex items-center gap-2.5 text-xs">
            <Cable className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <span className="text-zinc-400 block text-[10px]">
                PACH KABAL POVEZAN SA:
              </span>
              <span className="font-mono font-semibold text-emerald-300">
                {povezaniOpis}
              </span>
            </div>
          </div>
        )}

        <form onSubmit={handleSacuvaj} className="space-y-4">
          {/* Status porta */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Status porta
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusPorta)}
              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            >
              <option value="free">Slobodan (Siva)</option>
              <option value="active">Aktivan korisnik / uređaj (Zelena)</option>
              <option value="uplink">Uplink / Trunk veza (Plava)</option>
              <option value="reserved">Rezervisan (Žuta)</option>
              <option value="faulty">Neispravan / Kvar (Crvena)</option>
            </select>
          </div>

          {/* Povezivanje sa Patch Panelom ili drugim Switch-em u ormaru */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Povezano sa portom u ormaru (Patch Panel / Switch)
            </label>
            <select
              value={connectedPortId}
              onChange={(e) => setConnectedPortId(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            >
              <option value="">-- Nije povezano (direktno u uređaj) --</option>
              {ostaliUredjaji.map((ur) => (
                <optgroup key={ur.id} label={`${ur.name} (U${ur.u_position})`}>
                  {[...(ur.ports || [])]
                    .sort((a, b) => a.port_number - b.port_number)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {ur.name} → {p.port_label}
                        {p.endpoint_label ? ` [${p.endpoint_label}]` : ''}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </div>

          {/* Oznaka porta i VLAN */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">
                Oznaka interfejsa
              </label>
              <input
                type="text"
                value={portLabel}
                onChange={(e) => setPortLabel(e.target.value)}
                placeholder="npr. Gi1/0/1"
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">
                VLAN ID
              </label>
              <input
                type="number"
                value={vlanId}
                onChange={(e) => setVlanId(e.target.value)}
                placeholder="npr. 10"
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Krajnja tačka */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Krajnja tačka (Zidna utičnica / Kancelarija / Uređaj)
            </label>
            <input
              type="text"
              value={endpointLabel}
              onChange={(e) => setEndpointLabel(e.target.value)}
              placeholder="npr. Kancelarija 204 - Utičnica B2"
              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* MAC adresa */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              MAC adresa povezanog uređaja (opciono)
            </label>
            <input
              type="text"
              value={macAddress}
              onChange={(e) => setMacAddress(e.target.value)}
              placeholder="npr. 00:1A:2B:3C:4D:5E"
              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Napomene */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Napomena za tehničare
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="npr. PoE napajanje za kameru na ulazu, žuti patch kabl..."
              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Fotografija kabla / porta */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Fotografija kabla / porta
            </label>

            {prikazSlike ? (
              <div className="relative rounded-lg overflow-hidden border border-zinc-700">
                <img
                  src={prikazSlike}
                  alt="Slika porta"
                  className="w-full h-44 object-cover"
                />
                <button
                  type="button"
                  onClick={handleObrisiSliku}
                  className="absolute top-2 right-2 p-1.5 bg-red-600 hover:bg-red-500 rounded-md text-white cursor-pointer"
                  title="Obriši sliku"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-zinc-700 hover:border-emerald-500 rounded-lg cursor-pointer bg-zinc-950 transition-colors">
                {uploadSlike ? (
                  <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
                ) : (
                  <>
                    <Camera className="w-6 h-6 text-zinc-400 mb-1" />
                    <span className="text-xs text-zinc-400">
                      Uslikaj telefonom ili izaberi sliku
                    </span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleSlikaUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {/* Dugme za čuvanje */}
          <div className="pt-2 flex items-center gap-3">
            <button
              type="submit"
              disabled={cuvanje}
              className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium py-2.5 px-4 rounded-lg transition-colors cursor-pointer"
            >
              {cuvanje ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Sačuvaj izmene
            </button>
          </div>

          {poruka && (
            <div className="flex items-center gap-2 text-emerald-400 text-xs justify-center pt-1">
              <CheckCircle2 className="w-4 h-4" />
              {poruka}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
