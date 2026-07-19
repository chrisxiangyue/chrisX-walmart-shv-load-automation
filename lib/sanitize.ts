import type { SanitizedLoad, WalmartLoad } from "./types";

/** Convert Walmart MMDDYYYY (e.g. "07152026") to TMS DDMMYYYY (e.g. "15072026"). */
export function convertDate(mmddyyyy: string): string {
  const cleaned = mmddyyyy.replace(/\D/g, "");
  if (cleaned.length !== 8) {
    throw new Error(`Invalid date "${mmddyyyy}" — expected 8 digits in MMDDYYYY format`);
  }
  const mm = cleaned.slice(0, 2);
  const dd = cleaned.slice(2, 4);
  const yyyy = cleaned.slice(4, 8);
  return `${dd}${mm}${yyyy}`;
}

/** Strip commas and non-numeric symbols; return whole pounds as a number. */
export function parseWeight(raw: string | null): number {
  if (raw == null || raw.trim() === "") {
    throw new Error("Weight is missing");
  }
  const numeric = raw.replace(/[^\d.]/g, "");
  const weight = parseFloat(numeric);
  if (Number.isNaN(weight)) {
    throw new Error(`Could not parse weight from "${raw}"`);
  }
  return Math.round(weight);
}

export function mapEquipmentType(mode: string): {
  equipment_type: SanitizedLoad["equipment_type"];
  reviewed: boolean;
} {
  const normalized = mode.trim();
  if (normalized === "AMBIENT") {
    return { equipment_type: "Dry Van 53'", reviewed: true };
  }
  if (normalized === "Refrigerated" || normalized === "Freezer") {
    return { equipment_type: "Reefer 53'", reviewed: true };
  }
  return { equipment_type: "Reefer 53'", reviewed: false };
}

export function sanitizeLoad(raw: WalmartLoad): SanitizedLoad {
  const { equipment_type, reviewed } = mapEquipmentType(raw.mode);

  return {
    load_number: raw.load_no.trim(),
    bol_number: raw.frt_ord_no.trim(),
    shipper_name: raw.shipper_nm.trim(),
    origin_city: raw.orig_city.trim(),
    origin_state: raw.orig_st.trim(),
    destination_city: raw.dest_city.trim(),
    destination_state: raw.dest_st.trim(),
    ship_date: convertDate(raw.shp_dt),
    delivery_date: convertDate(raw.del_dt),
    weight: parseWeight(raw.wgt),
    equipment_type,
    reviewed,
  };
}

export function sanitizeLoads(rawLoads: WalmartLoad[]): {
  sanitized: SanitizedLoad[];
  errors: { load_no: string; message: string }[];
} {
  const sanitized: SanitizedLoad[] = [];
  const errors: { load_no: string; message: string }[] = [];

  for (const raw of rawLoads) {
    try {
      sanitized.push(sanitizeLoad(raw));
    } catch (err) {
      errors.push({
        load_no: raw.load_no,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return { sanitized, errors };
}
