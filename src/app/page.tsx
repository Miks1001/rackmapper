'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { Lokacija, RackOrmar, Uredjaj, Port, TipUredjaja } from '@/types/mreza';
import SwitchUredjaj from '@/components/SwitchUredjaj';
import PortPanel from '@/components/PortPanel';
import QrNalepnica from '@/components/QrNalepnica';
import QrSkener from '@/components/QrSkener';
import ConfigImport from '@/components/ConfigImport';
import TimModal from '@/components/TimModal';
import IpamPlanner from '@/components/IpamPlanner';
import ChangeLogFeed from '@/components/ChangeLogFeed';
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
  MapPin,
  Pencil,
  Trash2,
  X,
  BarChart3,
  Camera,
  Users,
  Network,
  History,
  Menu,
} from 'lucide-react';
import { User } from '@supabase/supabase-js';

type AktivniTab = 'rack' | 'ipam' | 'changelog';

interface SablonUredjaja {
  id: string;
  label: string;
  tip: TipUredjaja;
  nazivPrefiks: string;
  model: string;
  visinaU: number;
  portovi: number;
}

const BRZI_SABLONI: SablonUredjaja[] = [
  {
    id: 'mk-ccr2116',
    label: 'MikroTik CCR2116-12G-4S+ (16 portova, 1U)',
    tip: 'router',
    nazivPrefiks: 'MK-CCR2116',
    model: 'MikroTik CCR2116-12G-4S+',
    visinaU: 1,
    portovi: 16,
  },
  {
    id: 'cisco-9200l-48',
    label: 'Cisco Catalyst 9200L-48P-4G (48+4 portova, 1U)',
    tip: 'switch',
    nazivPrefiks: 'SW-CORE',
    model: 'Cisco Catalyst 9200L-48P-4G',
    visinaU: 1,
    portovi: 48,
  },
  {
    id: 'cisco-9200l-24',
    label: 'Cisco Catalyst 9200L-24P-4G (24+4 portova, 1U)',
    tip: 'switch',
    nazivPrefiks: 'SW-ACCESS',
    model: 'Cisco Catalyst 9200L-24P-4G',
    visinaU: 1,
    portovi: 24,
  },
  {
    id: 'pp-24',
    label: 'Patch Panel 24-Port Cat6 (1U)',
    tip: 'patch_panel',
    nazivPrefiks: 'PP-01',
    model: 'Cat6 24-Port UTP',
    visinaU: 1,
    portovi: 24,
  },
  {
    id: 'pp-48',
    label: 'Patch Panel 48-Port Cat6 (2U)',
    tip: 'patch_panel',
    nazivPrefiks: 'PP-01',
    model: 'Cat6 48-Port UTP',
    visinaU: 2,
    portovi: 48,
  },
  {
    id: 'cable-mgmt',
    label: 'Organizator kablova / Cable Management (1U)',
    tip: 'cable_mgmt',
    nazivPrefiks: 'ORG-01',
    model: '19" 1U Brush/Ring',
    visinaU: 1,
    portovi: 0,
  },
  {
    id: 'ups-2u',
    label: 'APC Smart-UPS 3000VA RM (2U)',
    tip: 'ups',
    nazivPrefiks: 'UPS-01',
    model: 'APC Smart-UPS 3000VA',
    visinaU: 2,
    portovi: 0,
  },
];

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [aktivniTab, setAktivniTab] = useState<AktivniTab>('rack');

  // Padajući meni (3 linije u gornjem levom uglu)
  const [meniOtvoren, setMeniOtvoren] = useState(false);
  const meniRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const zatvoriNaKlikVan = (e: MouseEvent) => {
      if (meniRef.current && !meniRef.current.contains(e.target as Node)) {
        setMeniOtvoren(false);
      }
    };
    document.addEventListener('mousedown', zatvoriNaKlikVan);
    return () => document.removeEventListener('mousedown', zatvoriNaKlikVan);
  }, []);

  // Stanja za login/registraciju
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [imeFirme, setImeFirme] = useState('');
  const [jeRegistracija, setJeRegistracija] = useState(false);
  const [authGreska, setAuthGreska] = useState<string | null>(null);

  // Podaci iz baze
  const [orgId, setOrgId] = useState<string>('');
  const [orgNaziv, setOrgNaziv] = useState<string>('');
  const [lokacije, setLokacije] = useState<Lokacija[]>([]);
  const [izabranaLokacijaId, setIzabranaLokacijaId] = useState<string>('');
  const [ormari, setOrmari] = useState<RackOrmar[]>([]);
  const [izabraniOrmarId, setIzabraniOrmarId] = useState<string>('');

  // Modali
  const [izabraniPort, setIzabraniPort] = useState<Port | null>(null);
  const [prikaziQr, setPrikaziQr] = useState(false);
  const [prikaziQrSkener, setPrikaziQrSkener] = useState(false);
  const [prikaziConfigImport, setPrikaziConfigImport] = useState(false);
  const [prikaziTim, setPrikaziTim] = useState(false);

  // Dodavanje nove lokacije
  const [prikaziNovuLokaciju, setPrikaziNovuLokaciju] = useState(false);
  const [nazivZgrade, setNazivZgrade] = useState('');
  const [spratLokacije, setSpratLokacije] = useState('');
  const [cuvanjeLokacije, setCuvanjeLokacije] = useState(false);

  // Izmena postojeće lokacije
  const [lokacijaZaIzmenu, setLokacijaZaIzmenu] = useState<Lokacija | null>(null);
  const [editZgrada, setEditZgrada] = useState('');
  const [editSprat, setEditSprat] = useState('');

  // Izmena postojećeg ormara
  const [ormarZaIzmenu, setOrmarZaIzmenu] = useState<RackOrmar | null>(null);
  const [editOrmarNaziv, setEditOrmarNaziv] = useState('');
  const [editOrmarUnits, setEditOrmarUnits] = useState(42);

  // Dodavanje novog uređaja
  const [prikaziNoviUredjaj, setPrikaziNoviUredjaj] = useState(false);
  const [izabraniSablonId, setIzabraniSablonId] = useState('');
  const [nazivUredjaja, setNazivUredjaja] = useState('');
  const [modelUredjaja, setModelUredjaja] = useState('');
  const [tipUredjaja, setTipUredjaja] = useState<TipUredjaja>('switch');
  const [pozicijaU, setPozicijaU] = useState(42);
  const [visinaU, setVisinaU] = useState(1);
  const [brojPortova, setBrojPortova] = useState(24);
  const [ipAdresaUredjaja, setIpAdresaUredjaja] = useState('');
  const [serijskiBrojUredjaja, setSerijskiBrojUredjaja] = useState('');
  const [dodavanjeUToku, setDodavanjeUToku] = useState(false);

  // Izmena postojećeg uređaja
  const [uredjajZaIzmenu, setUredjajZaIzmenu] = useState<Uredjaj | null>(null);
  const [editUredjajNaziv, setEditUredjajNaziv] = useState('');
  const [editUredjajModel, setEditUredjajModel] = useState('');
  const [editUredjajTip, setEditUredjajTip] = useState<TipUredjaja>('switch');
  const [editUredjajPozicija, setEditUredjajPozicija] = useState(42);
  const [editUredjajVisina, setEditUredjajVisina] = useState(1);
  const [editUredjajIp, setEditUredjajIp] = useState('');
  const [editUredjajSn, setEditUredjajSn] = useState('');

  // Globalna pretraga
  const [pretraga, setPretraga] = useState('');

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

    const { data: listaLokacija } = await supabase
      .from('locations')
      .select('id, organization_id, name, floor')
      .eq('organization_id', orgs.id)
      .order('created_at', { ascending: true });

    if (!listaLokacija || listaLokacija.length === 0) {
      setLokacije([]);
      setOrmari([]);
      return;
    }
    setLokacije(listaLokacija);

    const lokIds = listaLokacija.map((l) => l.id);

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
          ip_address,
          serial_number,
          ports (*)
        )
      `)
      .in('location_id', lokIds)
      .order('created_at', { ascending: true });

    const sviOrmari = (listaOrmara as unknown as RackOrmar[]) || [];
    setOrmari(sviOrmari);

    const params = new URLSearchParams(window.location.search);
    const qrTokenIzUrla = params.get('qr');

    if (qrTokenIzUrla) {
      const pogodjenOrmar = sviOrmari.find(
        (o) => o.qr_code_token === qrTokenIzUrla
      );
      if (pogodjenOrmar) {
        setAktivniTab('rack');
        setIzabranaLokacijaId(pogodjenOrmar.location_id);
        setIzabraniOrmarId(pogodjenOrmar.id);
        return;
      }
    }

    const aktivnaLokId =
      izabranaLokacijaId && listaLokacija.some((l) => l.id === izabranaLokacijaId)
        ? izabranaLokacijaId
        : listaLokacija[0].id;

    if (aktivnaLokId !== izabranaLokacijaId) {
      setIzabranaLokacijaId(aktivnaLokId);
    }

    const ormariNaLokaciji = sviOrmari.filter((o) => o.location_id === aktivnaLokId);
    if (
      ormariNaLokaciji.length > 0 &&
      !ormariNaLokaciji.some((o) => o.id === izabraniOrmarId)
    ) {
      setIzabraniOrmarId(ormariNaLokaciji[0].id);
    } else if (ormariNaLokaciji.length === 0) {
      setIzabraniOrmarId('');
    }
  }, [user, izabranaLokacijaId, izabraniOrmarId]);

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

  const handlePrimeniSablon = (sablonId: string) => {
    setIzabraniSablonId(sablonId);
    const sablon = BRZI_SABLONI.find((s) => s.id === sablonId);
    if (!sablon) return;

    setTipUredjaja(sablon.tip);
    setNazivUredjaja(sablon.nazivPrefiks);
    setModelUredjaja(sablon.model);
    setVisinaU(sablon.visinaU);
    setBrojPortova(sablon.portovi);
  };

  const handleQrSkeniran = (token: string) => {
    setPrikaziQrSkener(false);
    const pogodjenOrmar = ormari.find((o) => o.qr_code_token === token);
    if (pogodjenOrmar) {
      setAktivniTab('rack');
      setIzabranaLokacijaId(pogodjenOrmar.location_id);
      setIzabraniOrmarId(pogodjenOrmar.id);
      setIzabraniPort(null);
    } else {
      alert(`Ormar sa QR kodom "${token}" nije pronađen u ovom workspace-u.`);
    }
  };

  // --- LOKACIJE ---
  const handleKreirajLokaciju = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !nazivZgrade.trim()) return;

    setCuvanjeLokacije(true);
    let trenutniOrgId = orgId;

    if (!trenutniOrgId) {
      const { error: rpcError } = await supabase.rpc('kreiraj_pocetni_workspace', {
        naziv_firme: 'Moj IT Workspace',
      });
      if (rpcError) {
        alert('Greška pri kreiranju workspace-a: ' + rpcError.message);
        setCuvanjeLokacije(false);
        return;
      }
      const { data: orgs } = await supabase
        .from('organizations')
        .select('id')
        .limit(1)
        .single();
      if (orgs) trenutniOrgId = orgs.id;
    }

    const { data: novaLok, error } = await supabase
      .from('locations')
      .insert({
        organization_id: trenutniOrgId,
        name: nazivZgrade.trim(),
        floor: spratLokacije.trim() || 'Prizemlje',
      })
      .select()
      .single();

    setCuvanjeLokacije(false);

    if (error) {
      alert('Greška pri dodavanju lokacije: ' + error.message);
      return;
    }

    setNazivZgrade('');
    setSpratLokacije('');
    setPrikaziNovuLokaciju(false);
    setIzabranaLokacijaId(novaLok.id);
    setIzabraniOrmarId('');
    ucitajPodatke();
  };

  const otvoriIzmenuLokacije = (lok: Lokacija) => {
    setLokacijaZaIzmenu(lok);
    setEditZgrada(lok.name);
    setEditSprat(lok.floor || '');
  };

  const handleSacuvajIzmenuLokacije = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lokacijaZaIzmenu || !editZgrada.trim()) return;

    const { error } = await supabase
      .from('locations')
      .update({
        name: editZgrada.trim(),
        floor: editSprat.trim() || 'Prizemlje',
      })
      .eq('id', lokacijaZaIzmenu.id);

    if (error) {
      alert('Greška pri izmeni lokacije: ' + error.message);
      return;
    }

    setLokacijaZaIzmenu(null);
    ucitajPodatke();
  };

  const handleObrisiLokaciju = async (lok: Lokacija) => {
    const potvrda = window.confirm(
      `Da li si siguran da želiš da obrišeš lokaciju "${lok.name} (${lok.floor || 'Prizemlje'})"?\n\nOvim se trajno brišu i SVI ormari i uređaji na ovoj lokaciji!`
    );
    if (!potvrda) return;

    const { error } = await supabase.from('locations').delete().eq('id', lok.id);
    if (error) {
      alert('Greška pri brisanju lokacije: ' + error.message);
      return;
    }

    setIzabranaLokacijaId('');
    setIzabraniOrmarId('');
    ucitajPodatke();
  };

  const handlePromenaLokacije = (novaLokId: string) => {
    setIzabranaLokacijaId(novaLokId);
    const ormariTeLokacije = ormari.filter((o) => o.location_id === novaLokId);
    setIzabraniOrmarId(ormariTeLokacije[0]?.id || '');
    setIzabraniPort(null);
  };

  // --- ORMARI ---
  const handleKreirajOrmar = async () => {
    if (!user) return;

    const naziv = prompt('Unesi naziv novog Rack ormara (npr. RACK-01):', 'RACK-01');
    if (!naziv) return;

    let trenutniLocationId = izabranaLokacijaId;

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
      setIzabranaLokacijaId(noviLokId);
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

  const otvoriIzmenuOrmara = (ormar: RackOrmar) => {
    setOrmarZaIzmenu(ormar);
    setEditOrmarNaziv(ormar.name);
    setEditOrmarUnits(ormar.total_units || 42);
  };

  const handleSacuvajIzmenuOrmara = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ormarZaIzmenu || !editOrmarNaziv.trim()) return;

    const { error } = await supabase
      .from('racks')
      .update({
        name: editOrmarNaziv.trim(),
        total_units: editOrmarUnits,
      })
      .eq('id', ormarZaIzmenu.id);

    if (error) {
      alert('Greška pri izmeni ormara: ' + error.message);
      return;
    }

    setOrmarZaIzmenu(null);
    ucitajPodatke();
  };

  const handleObrisiOrmar = async (ormar: RackOrmar) => {
    const potvrda = window.confirm(
      `Da li si siguran da želiš da obrišeš ormar "${ormar.name}"?\n\nOvim se brišu i svi uređaji i portovi unutar ovog ormara!`
    );
    if (!potvrda) return;

    const { error } = await supabase.from('racks').delete().eq('id', ormar.id);
    if (error) {
      alert('Greška pri brisanju ormara: ' + error.message);
      return;
    }

    setIzabraniOrmarId('');
    setIzabraniPort(null);
    ucitajPodatke();
  };

  // --- UREĐAJI ---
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
      u_height: visinaU,
      port_count: tipUredjaja === 'cable_mgmt' ? 0 : brojPortova,
      ip_address: ipAdresaUredjaja.trim() || null,
      serial_number: serijskiBrojUredjaja.trim() || null,
    });

    setDodavanjeUToku(false);

    if (error) {
      alert('Greška pri dodavanju uređaja: ' + error.message);
      return;
    }

    setIzabraniSablonId('');
    setNazivUredjaja('');
    setModelUredjaja('');
    setIpAdresaUredjaja('');
    setSerijskiBrojUredjaja('');
    setPrikaziNoviUredjaj(false);
    ucitajPodatke();
  };

  const otvoriIzmenuUredjaja = (uredjaj: Uredjaj) => {
    setUredjajZaIzmenu(uredjaj);
    setEditUredjajNaziv(uredjaj.name);
    setEditUredjajModel(uredjaj.model || '');
    setEditUredjajTip(uredjaj.device_type);
    setEditUredjajPozicija(uredjaj.u_position);
    setEditUredjajVisina(uredjaj.u_height || 1);
    setEditUredjajIp(uredjaj.ip_address || '');
    setEditUredjajSn(uredjaj.serial_number || '');
  };

  const handleSacuvajIzmenuUredjaja = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uredjajZaIzmenu || !editUredjajNaziv.trim()) return;

    const { error } = await supabase
      .from('devices')
      .update({
        name: editUredjajNaziv.trim(),
        model: editUredjajModel.trim() || null,
        device_type: editUredjajTip,
        u_position: editUredjajPozicija,
        u_height: editUredjajVisina,
        ip_address: editUredjajIp.trim() || null,
        serial_number: editUredjajSn.trim() || null,
      })
      .eq('id', uredjajZaIzmenu.id);

    if (error) {
      alert('Greška pri izmeni uređaja: ' + error.message);
      return;
    }

    setUredjajZaIzmenu(null);
    ucitajPodatke();
  };

  const handleObrisiUredjaj = async (uredjaj: Uredjaj) => {
    const potvrda = window.confirm(
      `Da li si siguran da želiš da obrišeš uređaj "${uredjaj.name}" i sve njegove portove?`
    );
    if (!potvrda) return;

    const { error } = await supabase.from('devices').delete().eq('id', uredjaj.id);
    if (error) {
      alert('Greška pri brisanju uređaja: ' + error.message);
      return;
    }

    if (izabraniPort && uredjaj.ports?.some((p) => p.id === izabraniPort.id)) {
      setIzabraniPort(null);
    }
    ucitajPodatke();
  };

  const handleNumerisiPatchPanel = async (uredjaj: Uredjaj) => {
    const unos = prompt(
      `Unesi početni broj za numerisanje svih ${uredjaj.port_count} portova na Patch Panelu "${uredjaj.name}" (npr. 101):`,
      '101'
    );
    if (!unos) return;

    const pocetniBroj = parseInt(unos.trim(), 10);
    if (isNaN(pocetniBroj)) {
      alert('Moraš uneti validan ceo broj (npr. 101).');
      return;
    }

    const sortirani = [...(uredjaj.ports || [])].sort(
      (a, b) => a.port_number - b.port_number
    );

    for (let i = 0; i < sortirani.length; i++) {
      await supabase
        .from('ports')
        .update({
          port_label: String(pocetniBroj + i),
          updated_at: new Date().toISOString(),
          updated_by_email: user?.email || null,
        })
        .eq('id', sortirani[i].id);
    }

    ucitajPodatke();
  };

  // --- CSV IZVOZ ---
  const handleIzveziCsv = () => {
    if (!trenutniOrmar || !trenutniOrmar.devices) return;

    const mapaPortova = new Map<string, { uredjajNaziv: string; portLabel: string }>();
    trenutniOrmar.devices.forEach((ur) => {
      ur.ports?.forEach((p) => {
        mapaPortova.set(p.id, { uredjajNaziv: ur.name, portLabel: p.port_label });
      });
    });

    const zaglavlje = [
      'Zgrada / Lokacija',
      'Sprat',
      'Ormar',
      'U Pozicija',
      'Uredjaj',
      'IP Adresa',
      'Serijski Broj',
      'Port Br.',
      'Oznaka Porta',
      'Status',
      'VLAN',
      'Povezan Sa (Patch Panel/Switch)',
      'Krajnja Tacka / Uticnica',
      'MAC Adresa',
      'Napomena',
      'Poslednja Izmena',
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
          trenutnaLokacija?.name || '',
          trenutnaLokacija?.floor || '',
          trenutniOrmar.name,
          `U${ur.u_position}`,
          ur.name,
          ur.ip_address || '',
          ur.serial_number || '',
          String(p.port_number),
          p.port_label,
          p.status,
          p.vlan_id ? String(p.vlan_id) : '',
          povezanTekst,
          p.endpoint_label || '',
          p.mac_address || '',
          p.notes || '',
          p.updated_by_email || '',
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
    link.download = `${trenutnaLokacija?.name || 'Lokacija'}_${trenutniOrmar.name}.csv`;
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

  const trenutnaLokacija = lokacije.find((l) => l.id === izabranaLokacijaId);
  const ormariNaIzabranojLokaciji = ormari.filter(
    (o) => o.location_id === izabranaLokacijaId
  );
  const trenutniOrmar = ormariNaIzabranojLokaciji.find(
    (o) => o.id === izabraniOrmarId
  );
  const sortiraniUredjaji = [...(trenutniOrmar?.devices || [])].sort(
    (a, b) => b.u_position - a.u_position
  );

  let ormarUkupnoPortova = 0;
  let ormarZauzetoPortova = 0;
  let ormarSlobodnoPortova = 0;
  let ormarKvarPortova = 0;

  sortiraniUredjaji.forEach((ur) => {
    ur.ports?.forEach((p) => {
      ormarUkupnoPortova++;
      if (p.status === 'active' || p.status === 'uplink' || p.status === 'reserved') {
        ormarZauzetoPortova++;
      } else if (p.status === 'faulty') {
        ormarKvarPortova++;
      } else {
        ormarSlobodnoPortova++;
      }
    });
  });

  const globalniRezultati: {
    lokacija?: Lokacija;
    ormar: RackOrmar;
    uredjaj: Uredjaj;
    port: Port;
  }[] = [];

  if (pretraga.trim().length > 0) {
    const pojam = pretraga.toLowerCase();
    ormari.forEach((orm) => {
      const lok = lokacije.find((l) => l.id === orm.location_id);
      orm.devices?.forEach((ur) => {
        ur.ports?.forEach((p) => {
          const pogodak =
            p.port_label?.toLowerCase().includes(pojam) ||
            p.endpoint_label?.toLowerCase().includes(pojam) ||
            p.mac_address?.toLowerCase().includes(pojam) ||
            p.notes?.toLowerCase().includes(pojam) ||
            ur.name?.toLowerCase().includes(pojam) ||
            ur.ip_address?.toLowerCase().includes(pojam) ||
            ur.serial_number?.toLowerCase().includes(pojam) ||
            String(p.vlan_id || '').includes(pojam);
          if (pogodak) {
            globalniRezultati.push({ lokacija: lok, ormar: orm, uredjaj: ur, port: p });
          }
        });
      });
    });
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      {/* GORNJA NAVIGACIJA SA HAMBURGER MENIJEM (3 LINIJE) */}
      <header className="border-b border-zinc-800 bg-zinc-900/90 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          {/* LEVI UGAO: 3 LINIJE (PADUJUĆI MENI) + LOGO + AKTIVNI MODUL */}
          <div className="flex items-center gap-3 relative" ref={meniRef}>
            <button
              type="button"
              onClick={() => setMeniOtvoren(!meniOtvoren)}
              className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white border border-zinc-700 transition-colors cursor-pointer"
              title="Izaberi aplikaciju / modul"
            >
              {meniOtvoren ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div className="flex items-center gap-2">
              <Server className="w-6 h-6 text-emerald-500" />
              <span className="font-bold tracking-tight">RackMapper</span>
              <span className="text-zinc-600">/</span>
              <span className="text-xs font-mono font-semibold text-emerald-400">
                {aktivniTab === 'rack' && 'Ormari (Rack)'}
                {aktivniTab === 'ipam' && 'IPAM & Subneti'}
                {aktivniTab === 'changelog' && 'On-Call Change Log'}
              </span>
            </div>

            <span className="hidden lg:flex items-center gap-1 text-xs bg-zinc-800 text-zinc-300 px-2.5 py-1 rounded-full ml-2">
              <Building2 className="w-3.5 h-3.5 text-emerald-400" />
              {orgNaziv}
            </span>

            {/* PADAJUĆI MENI SA 3 APLIKACIJE */}
            {meniOtvoren && (
              <div className="absolute left-0 top-12 w-72 bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl p-2 z-50 space-y-1">
                <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                  Izaberi aplikaciju
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAktivniTab('rack');
                    setMeniOtvoren(false);
                  }}
                  className={`w-full flex items-start gap-3 p-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                    aktivniTab === 'rack'
                      ? 'bg-emerald-950/70 border border-emerald-500/40 text-white'
                      : 'hover:bg-zinc-800 text-zinc-300'
                  }`}
                >
                  <Layers className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">Ormari (RackMapper)</div>
                    <div className="text-[11px] text-zinc-400">
                      Zgrade, spratovi, switchevi, patch paneli i QR kodovi
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAktivniTab('ipam');
                    setMeniOtvoren(false);
                  }}
                  className={`w-full flex items-start gap-3 p-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                    aktivniTab === 'ipam'
                      ? 'bg-emerald-950/70 border border-emerald-500/40 text-white'
                      : 'hover:bg-zinc-800 text-zinc-300'
                  }`}
                >
                  <Network className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">IPAM & Subnet Planner</div>
                    <div className="text-[11px] text-zinc-400">
                      VLAN opsezi, slobodne IP adrese i CIDR kalkulator
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAktivniTab('changelog');
                    setMeniOtvoren(false);
                  }}
                  className={`w-full flex items-start gap-3 p-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                    aktivniTab === 'changelog'
                      ? 'bg-emerald-950/70 border border-emerald-500/40 text-white'
                      : 'hover:bg-zinc-800 text-zinc-300'
                  }`}
                >
                  <History className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">On-Call Change Log</div>
                    <div className="text-[11px] text-zinc-400">
                      Dnevnik izmena na mreži, firewall-u i serverima
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* DESNI DEO: QR SKENER, TIM I ODJAVA */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPrikaziQrSkener(true)}
              className="flex items-center gap-1.5 text-xs bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 px-3 py-1.5 rounded-lg cursor-pointer"
              title="Otvori kameru i skeniraj QR nalepnicu na ormaru"
            >
              <Camera className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Skeniraj QR</span>
            </button>

            {orgId && (
              <button
                onClick={() => setPrikaziTim(true)}
                className="flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 px-3 py-1.5 rounded-lg border border-zinc-700 cursor-pointer"
                title="Upravljaj članovima IT tima"
              >
                <Users className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Tim</span>
              </button>
            )}

            <button
              onClick={() => supabase.auth.signOut()}
              className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 px-3 py-1.5 rounded-lg cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Odjavi se</span>
            </button>
          </div>
        </div>
      </header>

      {/* GLAVNI SADRŽAJ ZAVISNO OD IZABRANOG MODULA IZ MENIJA */}
      <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        {aktivniTab === 'ipam' && orgId && (
          <IpamPlanner
            orgId={orgId}
            userEmail={user.email}
            lokacije={lokacije}
            ormari={ormari}
          />
        )}

        {aktivniTab === 'changelog' && orgId && (
          <ChangeLogFeed
            orgId={orgId}
            userEmail={user.email}
            lokacije={lokacije}
            ormari={ormari}
          />
        )}

        {aktivniTab === 'rack' && (
          <>
            {/* TRAKA ZA IZBOR ZGRADE / SPRATA I ORMARA */}
            <div className="bg-zinc-900 p-4 rounded-xl border border-zinc-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-emerald-400 mr-1" />
                  {lokacije.length > 0 ? (
                    <select
                      value={izabranaLokacijaId}
                      onChange={(e) => handlePromenaLokacije(e.target.value)}
                      className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-medium"
                    >
                      {lokacije.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name} {l.floor ? `— ${l.floor}` : ''}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-sm text-zinc-400">Nema zgrada</span>
                  )}

                  {trenutnaLokacija && (
                    <>
                      <button
                        onClick={() => otvoriIzmenuLokacije(trenutnaLokacija)}
                        title="Izmeni naziv zgrade ili sprata"
                        className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleObrisiLokaciju(trenutnaLokacija)}
                        title="Obriši ovu lokaciju"
                        className="p-2 rounded-lg bg-zinc-800 hover:bg-red-950 text-zinc-400 hover:text-red-400 border border-zinc-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}

                  <button
                    onClick={() => setPrikaziNovuLokaciju(!prikaziNovuLokaciju)}
                    className="flex items-center gap-1 text-xs bg-zinc-800 hover:bg-zinc-700 px-3 py-2 rounded-lg border border-zinc-700 cursor-pointer ml-1"
                  >
                    <Plus className="w-3.5 h-3.5 text-emerald-400" /> Nova lokacija
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Layers className="w-4 h-4 text-emerald-400 mr-1" />
                  {ormariNaIzabranojLokaciji.length > 0 ? (
                    <select
                      value={izabraniOrmarId}
                      onChange={(e) => setIzabraniOrmarId(e.target.value)}
                      className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-medium"
                    >
                      {ormariNaIzabranojLokaciji.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name} ({o.total_units}U)
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-sm text-zinc-400">Nema ormara</span>
                  )}

                  {trenutniOrmar && (
                    <>
                      <button
                        onClick={() => otvoriIzmenuOrmara(trenutniOrmar)}
                        title="Izmeni naziv ili visinu ormara"
                        className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleObrisiOrmar(trenutniOrmar)}
                        title="Obriši ovaj ormar"
                        className="p-2 rounded-lg bg-zinc-800 hover:bg-red-950 text-zinc-400 hover:text-red-400 border border-zinc-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}

                  <button
                    onClick={handleKreirajOrmar}
                    className="flex items-center gap-1 text-xs bg-zinc-800 hover:bg-zinc-700 px-3 py-2 rounded-lg border border-zinc-700 cursor-pointer ml-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Novi ormar
                  </button>
                </div>
              </div>

              {prikaziNovuLokaciju && (
                <form
                  onSubmit={handleKreirajLokaciju}
                  className="pt-3 border-t border-zinc-800 grid sm:grid-cols-3 gap-3 items-end"
                >
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">
                      Naziv zgrade / objekta
                    </label>
                    <input
                      type="text"
                      required
                      value={nazivZgrade}
                      onChange={(e) => setNazivZgrade(e.target.value)}
                      placeholder="npr. Upravna zgrada / Salon Beograd"
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">
                      Sprat / Prostorija
                    </label>
                    <input
                      type="text"
                      required
                      value={spratLokacije}
                      onChange={(e) => setSpratLokacije(e.target.value)}
                      placeholder="npr. 2. Sprat - Server soba"
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={cuvanjeLokacije}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-2 px-4 rounded-lg text-sm cursor-pointer"
                  >
                    {cuvanjeLokacije ? 'Čuvanje...' : 'Sačuvaj lokaciju'}
                  </button>
                </form>
              )}

              {/* Drugi red: Globalna pretraga i akcije nad ormarom */}
              <div className="pt-3 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={pretraga}
                    onChange={(e) => setPretraga(e.target.value)}
                    placeholder="Globalna pretraga (broj porta, utičnica, IP, VLAN, MAC)..."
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
            </div>

            {/* REZULTATI GLOBALNE PRETRAGE */}
            {pretraga.trim().length > 0 && (
              <div className="bg-zinc-900 border border-emerald-500/40 rounded-xl p-4">
                <h3 className="text-xs font-mono text-emerald-400 mb-2">
                  GLOBALNA PRETRAGA KROZ SVE ZGRADE ({globalniRezultati.length})
                </h3>
                {globalniRezultati.length === 0 ? (
                  <p className="text-xs text-zinc-400">Nema pronađenih rezultata.</p>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {globalniRezultati.map(({ lokacija, ormar, uredjaj, port }) => (
                      <button
                        key={port.id}
                        onClick={() => {
                          if (lokacija) setIzabranaLokacijaId(lokacija.id);
                          setIzabraniOrmarId(ormar.id);
                          setIzabraniPort(port);
                        }}
                        className="text-left p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-emerald-500 transition-colors cursor-pointer"
                      >
                        <div className="text-[10px] font-mono text-zinc-400 mb-0.5">
                          {lokacija?.name} ({lokacija?.floor}) • {ormar.name}
                        </div>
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

            {/* FORMA ZA DODAVANJE NOVOG UREĐAJA SA BRZIM ŠABLONIMA */}
            {prikaziNoviUredjaj && (
              <form
                onSubmit={handleDodajUredjaj}
                className="bg-zinc-900 border border-zinc-700 rounded-xl p-4 space-y-3"
              >
                <div className="pb-3 border-b border-zinc-800 flex flex-wrap items-center gap-3">
                  <label className="text-xs font-mono text-emerald-400">
                    Brzi šablon uređaja:
                  </label>
                  <select
                    value={izabraniSablonId}
                    onChange={(e) => handlePrimeniSablon(e.target.value)}
                    className="flex-1 min-w-[240px] max-w-md bg-zinc-950 border border-emerald-500/40 rounded-lg px-3 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-emerald-400"
                  >
                    <option value="">-- Ručni unos ili izaberi gotov model --</option>
                    {BRZI_SABLONI.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Tip uređaja</label>
                    <select
                      value={tipUredjaja}
                      onChange={(e) => {
                        const noviTip = e.target.value as TipUredjaja;
                        setTipUredjaja(noviTip);
                        if (noviTip === 'cable_mgmt' || noviTip === 'ups') {
                          setBrojPortova(0);
                        }
                      }}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                    >
                      <option value="switch">Switch</option>
                      <option value="patch_panel">Patch Panel</option>
                      <option value="router">Router</option>
                      <option value="firewall">Firewall</option>
                      <option value="server">Server</option>
                      <option value="nas">NAS / Storage</option>
                      <option value="kvm">KVM Konzola</option>
                      <option value="ups">UPS</option>
                      <option value="cable_mgmt">Cable Management (Organizator)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Naziv uređaja</label>
                    <input
                      type="text"
                      required
                      value={nazivUredjaja}
                      onChange={(e) => setNazivUredjaja(e.target.value)}
                      placeholder="npr. MK-CCR2116 ili PP-01"
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Model (opciono)</label>
                    <input
                      type="text"
                      value={modelUredjaja}
                      onChange={(e) => setModelUredjaja(e.target.value)}
                      placeholder="npr. MikroTik CCR2116-12G-4S+"
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Poz. U</label>
                      <input
                        type="number"
                        min={1}
                        max={52}
                        value={pozicijaU}
                        onChange={(e) => setPozicijaU(Number(e.target.value))}
                        className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-2 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Visina</label>
                      <select
                        value={visinaU}
                        onChange={(e) => setVisinaU(Number(e.target.value))}
                        className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-2 text-sm font-mono"
                      >
                        <option value={1}>1U</option>
                        <option value={2}>2U</option>
                        <option value={3}>3U</option>
                        <option value={4}>4U</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Portova</label>
                      <select
                        value={brojPortova}
                        onChange={(e) => setBrojPortova(Number(e.target.value))}
                        className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-2 text-sm font-mono"
                      >
                        <option value={0}>0</option>
                        <option value={4}>4</option>
                        <option value={8}>8</option>
                        <option value={16}>16</option>
                        <option value={24}>24</option>
                        <option value={48}>48</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">
                      Management IP adresa (opciono)
                    </label>
                    <input
                      type="text"
                      value={ipAdresaUredjaja}
                      onChange={(e) => setIpAdresaUredjaja(e.target.value)}
                      placeholder="npr. 10.10.1.1"
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">
                      Serijski broj / S/N (opciono)
                    </label>
                    <input
                      type="text"
                      value={serijskiBrojUredjaja}
                      onChange={(e) => setSerijskiBrojUredjaja(e.target.value)}
                      placeholder="npr. HEC08X..."
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={dodavanjeUToku}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-2 px-4 rounded-lg text-sm cursor-pointer"
                  >
                    {dodavanjeUToku ? 'Dodavanje...' : 'Sačuvaj uređaj'}
                  </button>
                </div>
              </form>
            )}

            {/* VIZUELNI PRIKAZ RACK ORMARA */}
            {trenutniOrmar ? (
              <div className="bg-zinc-900/50 border-2 border-zinc-800 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-zinc-200">
                      ORMAR: {trenutniOrmar.name}
                    </span>
                    {trenutnaLokacija && (
                      <span className="text-xs font-mono text-zinc-400 bg-zinc-800/80 px-2 py-0.5 rounded">
                        {trenutnaLokacija.name} ({trenutnaLokacija.floor || 'Prizemlje'})
                      </span>
                    )}

                    {ormarUkupnoPortova > 0 && (
                      <div className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 px-3 py-1 rounded-lg text-xs font-mono">
                        <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-zinc-300">
                          Ukupno: <strong>{ormarUkupnoPortova}</strong>
                        </span>
                        <span className="text-zinc-600">|</span>
                        <span className="text-emerald-400">
                          Zauzeto: <strong>{ormarZauzetoPortova}</strong>
                        </span>
                        <span className="text-zinc-600">|</span>
                        <span className="text-zinc-400">
                          Slobodno: <strong>{ormarSlobodnoPortova}</strong>
                        </span>
                        {ormarKvarPortova > 0 && (
                          <>
                            <span className="text-zinc-600">|</span>
                            <span className="text-red-400">
                              Kvar: <strong>{ormarKvarPortova}</strong>
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>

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
                        onIzmeniUredjaj={otvoriIzmenuUredjaja}
                        onObrisiUredjaj={handleObrisiUredjaj}
                        onNumerisiPatchPanel={handleNumerisiPatchPanel}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 text-zinc-500 text-sm">
                    Ormar je prazan. Klikni na <strong>&quot;+ Dodaj uređaj&quot;</strong> da ubaciš opremu.
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-16 bg-zinc-900/40 border border-dashed border-zinc-800 rounded-xl">
                <p className="text-zinc-400 text-sm mb-3">
                  Na ovoj lokaciji ({trenutnaLokacija?.name} — {trenutnaLokacija?.floor}) još nema Rack ormara.
                </p>
                <button
                  onClick={handleKreirajOrmar}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium px-4 py-2 rounded-lg cursor-pointer"
                >
                  + Kreiraj Rack ormar ovde
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* MODAL ZA IZMENU LOKACIJE */}
      {lokacijaZaIzmenu && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-xl max-w-md w-full p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800">
              <h3 className="font-bold text-sm">Izmeni Zgradu / Sprat</h3>
              <button
                onClick={() => setLokacijaZaIzmenu(null)}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSacuvajIzmenuLokacije} className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Naziv zgrade</label>
                <input
                  type="text"
                  required
                  value={editZgrada}
                  onChange={(e) => setEditZgrada(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Sprat / Prostorija</label>
                <input
                  type="text"
                  required
                  value={editSprat}
                  onChange={(e) => setEditSprat(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-500 font-medium py-2 rounded-lg text-sm cursor-pointer"
              >
                Sačuvaj izmene
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL ZA IZMENU ORMARA */}
      {ormarZaIzmenu && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-xl max-w-md w-full p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800">
              <h3 className="font-bold text-sm">Izmeni Rack Ormar</h3>
              <button
                onClick={() => setOrmarZaIzmenu(null)}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSacuvajIzmenuOrmara} className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Naziv ormara</label>
                <input
                  type="text"
                  required
                  value={editOrmarNaziv}
                  onChange={(e) => setEditOrmarNaziv(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Visina (U)</label>
                <input
                  type="number"
                  min={4}
                  max={52}
                  value={editOrmarUnits}
                  onChange={(e) => setEditOrmarUnits(Number(e.target.value))}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-500 font-medium py-2 rounded-lg text-sm cursor-pointer"
              >
                Sačuvaj izmene
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL ZA IZMENU UREĐAJA */}
      {uredjajZaIzmenu && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-xl max-w-md w-full p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800">
              <h3 className="font-bold text-sm">Izmeni Uređaj</h3>
              <button
                onClick={() => setUredjajZaIzmenu(null)}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSacuvajIzmenuUredjaja} className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Naziv uređaja</label>
                <input
                  type="text"
                  required
                  value={editUredjajNaziv}
                  onChange={(e) => setEditUredjajNaziv(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Model</label>
                <input
                  type="text"
                  value={editUredjajModel}
                  onChange={(e) => setEditUredjajModel(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Tip</label>
                  <select
                    value={editUredjajTip}
                    onChange={(e) => setEditUredjajTip(e.target.value as TipUredjaja)}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-2 text-sm"
                  >
                    <option value="switch">Switch</option>
                    <option value="patch_panel">Patch Panel</option>
                    <option value="router">Router</option>
                    <option value="firewall">Firewall</option>
                    <option value="server">Server</option>
                    <option value="nas">NAS</option>
                    <option value="kvm">KVM</option>
                    <option value="ups">UPS</option>
                    <option value="cable_mgmt">Organizator</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Poz. U</label>
                  <input
                    type="number"
                    min={1}
                    max={52}
                    value={editUredjajPozicija}
                    onChange={(e) => setEditUredjajPozicija(Number(e.target.value))}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Visina U</label>
                  <select
                    value={editUredjajVisina}
                    onChange={(e) => setEditUredjajVisina(Number(e.target.value))}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-2 text-sm font-mono"
                  >
                    <option value={1}>1U</option>
                    <option value={2}>2U</option>
                    <option value={3}>3U</option>
                    <option value={4}>4U</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">IP adresa</label>
                  <input
                    type="text"
                    value={editUredjajIp}
                    onChange={(e) => setEditUredjajIp(e.target.value)}
                    placeholder="10.10.1.15"
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Serijski broj</label>
                  <input
                    type="text"
                    value={editUredjajSn}
                    onChange={(e) => setEditUredjajSn(e.target.value)}
                    placeholder="S/N"
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-500 font-medium py-2 rounded-lg text-sm cursor-pointer"
              >
                Sačuvaj izmene
              </button>
            </form>
          </div>
        </div>
      )}

      {/* BOČNI PANEL ZA IZMENU IZABRANOG PORTA */}
      {trenutniOrmar && (
        <PortPanel
          port={izabraniPort}
          orgId={orgId}
          rackId={trenutniOrmar.id}
          userEmail={user.email}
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

      {/* MODAL ZA SKENIRANJE QR KODA KAMEROM */}
      {prikaziQrSkener && (
        <QrSkener
          onSkenirano={handleQrSkeniran}
          onZatvori={() => setPrikaziQrSkener(false)}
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

      {/* MODAL ZA UPRAVLJANJE TIMOM */}
      {orgId && prikaziTim && (
        <TimModal
          orgId={orgId}
          orgNaziv={orgNaziv}
          onZatvori={() => setPrikaziTim(false)}
        />
      )}
    </div>
  );
}
