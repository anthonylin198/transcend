export type RealtimeConnection = {
  peer: RTCPeerConnection;
  dataChannel: RTCDataChannel;
  localStream: MediaStream;
  audio: HTMLAudioElement;
  close: () => void;
  mode?: "dispatch" | "resume";
  resumeContext?: string | null;
};

const REALTIME_CALLS_URL = "https://api.openai.com/v1/realtime/calls";

export function describeMediaError(error: unknown): string {
  const name =
    typeof error === "object" && error !== null && "name" in error
      ? String((error as { name?: string }).name)
      : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Microphone access is blocked. Allow the microphone for this site and try again.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No microphone was found. Connect a microphone and try again.";
  }
  if (name === "NotReadableError") {
    return "The microphone is in use by another app. Close it and try again.";
  }
  return "The microphone could not be started.";
}

export async function connectWebRTC(
  ephemeralKey: string,
): Promise<RealtimeConnection> {
  const localStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });
  const peer = new RTCPeerConnection();
  const audio = document.createElement("audio");
  audio.autoplay = true;
  audio.setAttribute("playsinline", "true");
  peer.ontrack = (event) => {
    audio.srcObject = event.streams[0] ?? new MediaStream([event.track]);
    void audio.play().catch(() => undefined);
  };
  for (const track of localStream.getTracks()) {
    peer.addTrack(track, localStream);
  }
  const dataChannel = peer.createDataChannel("oai-events");
  const offer = await peer.createOffer();
  await peer.setLocalDescription(offer);
  await waitForIce(peer);
  const sdp = peer.localDescription?.sdp;
  if (!sdp) {
    release({ peer, dataChannel, localStream, audio, close: () => undefined });
    throw new Error("The voice connection did not produce an offer.");
  }
  const response = await fetch(REALTIME_CALLS_URL, {
    method: "POST",
    body: sdp,
    headers: {
      Authorization: `Bearer ${ephemeralKey}`,
      "Content-Type": "application/sdp",
    },
  });
  const answerSdp = await response.text();
  if (!response.ok) {
    release({ peer, dataChannel, localStream, audio, close: () => undefined });
    throw new Error(
      answerSdp
        ? `The voice session was rejected. ${answerSdp.slice(0, 180)}`
        : "The voice session was rejected.",
    );
  }
  await peer.setRemoteDescription({ type: "answer", sdp: answerSdp });
  const connection: RealtimeConnection = {
    peer,
    dataChannel,
    localStream,
    audio,
    close: () => release(connection),
  };
  return connection;
}

export function release(connection: RealtimeConnection) {
  connection.dataChannel.onmessage = null;
  connection.dataChannel.onopen = null;
  connection.dataChannel.onerror = null;
  if (connection.dataChannel.readyState === "open") {
    connection.dataChannel.close();
  }
  for (const sender of connection.peer.getSenders()) {
    sender.track?.stop();
  }
  for (const track of connection.localStream.getTracks()) {
    track.stop();
  }
  connection.peer.ontrack = null;
  connection.peer.close();
  connection.audio.pause();
  connection.audio.srcObject = null;
  connection.audio.remove();
}

function waitForIce(peer: RTCPeerConnection): Promise<void> {
  if (peer.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const timeout = window.setTimeout(finish, 2000);
    const onChange = () => {
      if (peer.iceGatheringState === "complete") finish();
    };
    function finish() {
      window.clearTimeout(timeout);
      peer.removeEventListener("icegatheringstatechange", onChange);
      resolve();
    }
    peer.addEventListener("icegatheringstatechange", onChange);
  });
}
