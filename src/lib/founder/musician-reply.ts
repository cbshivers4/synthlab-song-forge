/** The reply an owner sends back to a musician straight from the founder dashboard. */

export type MusicianReplyTarget = {
  name: string;
  email: string;
  message: string;
  request_type: string;
  project_name?: string | null;
};

/** "Re: your collaboration request — Test Song (SYNCLAB)" so the musician knows what it answers. */
export function musicianReplySubject(request: MusicianReplyTarget): string {
  const kind = request.request_type === "recording" ? "recording" : "collaboration";
  const project = request.project_name?.trim();
  return `Re: your ${kind} request${project ? ` — ${project}` : ""} (SYNCLAB)`;
}

/** Blank space to type in, then the musician's own words quoted underneath. */
export function musicianReplyBody(request: MusicianReplyTarget): string {
  return `\n\n---\n${request.name} wrote:\n\n${request.message}\n`;
}

export function musicianReplyLink(request: MusicianReplyTarget): string {
  const subject = encodeURIComponent(musicianReplySubject(request));
  const body = encodeURIComponent(musicianReplyBody(request));
  return `mailto:${encodeURIComponent(request.email)}?subject=${subject}&body=${body}`;
}
