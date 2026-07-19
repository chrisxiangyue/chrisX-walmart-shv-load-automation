export interface WalmartLoad {
  load_no: string;
  tender_id: string;
  frt_ord_no: string;
  carrier_scac: string;
  shipper_nm: string;
  vendor_nbr: string;
  orig_city: string;
  orig_st: string;
  dc_nbr: string;
  dest_city: string;
  dest_st: string;
  dept_nbr: string;
  shp_dt: string;
  del_dt: string;
  pallet_cnt: string;
  case_cnt: string;
  wgt: string | null;
  dist_mi: string;
  hazmat_flg: string;
  mode: string;
}

export interface WalmartLoadsResponse {
  source: string;
  count: number;
  loads: WalmartLoad[];
}

export interface TmsLoad {
  load_number: string;
  bol_number: string;
  shipper_name: string;
  origin_city: string;
  origin_state: string;
  destination_city: string;
  destination_state: string;
  ship_date: string;
  delivery_date: string;
  weight: number;
  equipment_type: "Dry Van 53'" | "Reefer 53'";
}

export interface SanitizedLoad extends TmsLoad {
  reviewed: boolean;
}

export type RecordStatus = "pending" | "success" | "failure" | "review";

export interface LoadLogEntry {
  load_no: string;
  status: RecordStatus;
  reviewed?: boolean;
  /** True when equipment type used Reefer fallback for an unmapped mode. */
  needsReview?: boolean;
  raw_mode?: string;
  equipment_type?: string;
  message?: string;
  /** Secondary note after TMS push (e.g. placeholder equipment accepted). */
  tmsNote?: string;
  errors?: string[];
}
