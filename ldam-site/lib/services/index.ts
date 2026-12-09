/**
 * Service barrel: the one place the screens import crypto and NFC from.
 * Everything runs in the browser. There is no server, account or network call.
 */

export {
  encryptProfile,
  decryptProfile,
  appendLogEntry,
  decryptOk,
  type DecryptResult,
} from "./crypto";

export {
  writeToTag,
  setTagWriter,
  setTagEraser,
  eraseTag,
  readFromTag,
  nfcMode,
  estimateEncodedBytes,
  tagWriteErrorMessage,
  notBlankMessage,
  TAG_CAPACITY_BYTES,
  type CardHeld,
  type WriteOptions,
  type NfcMode,
  type TagWriteError,
  type TagWriteResult,
  type TagWriter,
  type TagEraser,
} from "./nfc";
