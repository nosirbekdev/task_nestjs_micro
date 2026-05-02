export interface EventMessage {
  eventId: string;
  type: string;
  timestamp: string;
  payload: Record<string, unknown>;
}

export interface PublishResult {
  success: boolean;
  eventId: string;
  message: string;
}
