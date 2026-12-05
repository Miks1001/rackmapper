export type TipUredjaja =
  | 'switch'
  | 'patch_panel'
  | 'router'
  | 'firewall'
  | 'ups'
  | 'server'
  | 'nas'
  | 'kvm'
  | 'cable_mgmt';

export type StatusPorta = 'free' | 'active' | 'uplink' | 'reserved' | 'faulty';
export type StatusIpAdrese = 'free' | 'active' | 'reserved' | 'dhcp';
export type KategorijaPromene = 'network' | 'firewall' | 'server' | 'hardware' | 'maintenance';

export interface Lokacija {
  id: string;
  organization_id: string;
  name: string;
  floor?: string | null;
}

export interface Port {
  id: string;
  device_id: string;
  port_number: number;
  port_label: string;
  status: StatusPorta;
  vlan_id?: number | null;
  endpoint_label?: string | null;
  mac_address?: string | null;
  notes?: string | null;
  photo_url?: string | null;
  connected_port_id?: string | null;
  updated_at?: string;
  updated_by_email?: string | null;
}

export interface Uredjaj {
  id: string;
  rack_id: string;
  name: string;
  model?: string | null;
  device_type: TipUredjaja;
  u_position: number;
  u_height?: number;
  port_count: number;
  ip_address?: string | null;
  serial_number?: string | null;
  ports?: Port[];
}

export interface RackOrmar {
  id: string;
  location_id: string;
  name: string;
  total_units: number;
  qr_code_token: string;
  devices?: Uredjaj[];
}

export interface IpSubnet {
  id: string;
  organization_id: string;
  location_id?: string | null;
  cidr: string;
  vlan_id?: number | null;
  name: string;
  gateway?: string | null;
  description?: string | null;
}

export interface IpAdresa {
  id: string;
  subnet_id: string;
  ip_address: string;
  status: StatusIpAdrese;
  hostname?: string | null;
  mac_address?: string | null;
  description?: string | null;
  device_id?: string | null;
  port_id?: string | null;
  updated_at?: string;
  updated_by_email?: string | null;
}

export interface ChangeLogZapis {
  id: string;
  organization_id: string;
  location_id?: string | null;
  device_id?: string | null;
  category: KategorijaPromene;
  title: string;
  details?: string | null;
  author_email?: string | null;
  created_at: string;
}
