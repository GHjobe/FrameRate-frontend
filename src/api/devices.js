import { http } from './client'

// Devices (browsers) that were stopped from making a second account, and the ones a moderator
// approved as shared. Backend device: {id, blockedAttempts, lastBlockedAt, accounts: [{userId, username, shared}],
// hasException, exceptionNote}.
export const getDevices = async () => (await http.get('/mod/devices')).data.devices

// A shared device (a family laptop, a library computer) may register more accounts.
export const approveDevice = async (deviceId, note) =>
  (await http.post('/mod/device-exceptions', { deviceId, note: note.trim() })).data

export const revokeDevice = async (deviceId, note) =>
  (await http.delete(`/mod/device-exceptions/${deviceId}`, { data: { note: note.trim() } })).data
