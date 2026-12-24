export const STOPPED = 'The app has stopped. Open it again from the desktop icon.';

/** An error whose message can be shown as it is. Status 0 means the server didn't answer. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  const headers: Record<string, string> = { 'X-Guitar-App': '1' };
  const isForm = body instanceof FormData; // the browser sets the type of a form itself
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined || isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, STOPPED);
  }
  if (!response.ok) throw new ApiError(response.status, messageFor(response.status, await response.text()));
  return response;
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const text = await (await send(method, path, body)).text();
  return (text ? JSON.parse(text) : undefined) as T;
}

function messageFor(status: number, text: string): string {
  try {
    const { detail } = JSON.parse(text) as { detail?: unknown };
    if (typeof detail === 'string') return detail;
  } catch {
    // not from our server code, so there's nothing readable in it
  }
  return status === 422 ? "That didn't work. Check what you entered." : 'Something went wrong. Try again.';
}

export const api = {
  get: <T>(path: string) => call<T>('GET', path),
  post: <T>(path: string, body?: unknown) => call<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => call<T>('PATCH', path, body),
  put: <T>(path: string, body: unknown) => call<T>('PUT', path, body),
  del: <T>(path: string) => call<T>('DELETE', path),
  upload: <T>(path: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return call<T>('POST', path, form);
  },
  /** Ask for a file, and hand it to the browser to save. */
  download: async (path: string, fallbackName: string) => {
    const response = await send('POST', path);
    const name = /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') ?? '')?.[1];
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await response.blob());
    link.download = name ?? fallbackName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  },
};
