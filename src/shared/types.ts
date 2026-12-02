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

/** What the page sends when logging or editing an interview, in the order the page shows it. */
export interface InterviewInput {
  /** When the interview happened (ISO). */
  interviewAt: string;
  /** Who did the call. */
  name: string;
  /** Who the interview was with. */
  withName: string;
  /** Country (nationality) of the person the interview was with. Optional. */
  country: string;
  /** A few sentences about the interview. */
  details: string;
  /** Anything else that happened during the interview. Optional. */
  etc: string;
}

export interface Interview extends InterviewInput {
  id: string;
  /** Account that logged the entry; only this account may edit it. */
  userId: string;
  createdAt: string;
  updatedAt: string;
}
