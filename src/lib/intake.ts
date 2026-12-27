import type { Staff } from './model';

export type IntakeSource = {
  id: string;
  object_key: string;
  filename: string;
  byte_size: number;
  sha256: string;
  version: number;
  uploader_name: string;
  uploaded_by: string;
  created_at: string;
  pages: number | null;
  verified_by: string | null;
  verified_at: string | null;
};

export type IntakeTarget = {
  id: string;
  source_id: string;
  revision: number;
  created_by: string;
  created_at: string;
  edited_by: string;
  edited_at: string;
};

export function canUseIntake(staff: Staff) {
  return staff.active && staff.job_read && staff.job_edit && staff.attachment_upload && staff.attachment_read;
}
