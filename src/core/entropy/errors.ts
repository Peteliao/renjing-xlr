export class CryptoUnavailableError extends Error {
  override readonly name = "CryptoUnavailableError";

  constructor(message = "crypto.getRandomValues 不可用") {
    super(message);
  }
}

export class CameraUnavailableError extends Error {
  override readonly name = "CameraUnavailableError";

  constructor(message = "摄像头不可用") {
    super(message);
  }
}

export function abortError(): DOMException {
  return new DOMException("Aborted", "AbortError");
}
