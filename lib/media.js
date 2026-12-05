export function getMediaType(
  message = {}
) {

  if (
    message.imageMessage
  ) {

    return "image";
  }


  if (
    message.videoMessage
  ) {

    return "video";
  }


  if (
    message.audioMessage
  ) {

    return "audio";
  }


  if (
    message.stickerMessage
  ) {

    return "sticker";
  }


  if (
    message.documentMessage
  ) {

    return "document";
  }


  return null;
}
