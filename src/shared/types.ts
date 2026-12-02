/** Shapes shared by the API and the page. */

export type Role = "admin" | "user";
export type UserStatus = "pending" | "approved" | "rejected";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  createdAt: string;
}

export const FORMATS = ["", "phone", "video", "in-person"] as const;
export type InterviewFormat = (typeof FORMATS)[number];

export const FORMAT_LABELS: Record<InterviewFormat, string> = {
  "": "Not set",
  phone: "Phone",
  video: "Video",
  "in-person": "In person",
};

/** What the page sends when logging or editing an interview. */
export interface InterviewInput {
  interviewAt: string;
  company: string;
  interviewer: string;
  position: string;
  format: InterviewFormat;
  details: string;
}

export interface Interview extends InterviewInput {
  id: string;
  userId: string;
  userName: string;
  createdAt: string;
  updatedAt: string;
}
