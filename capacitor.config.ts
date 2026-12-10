import type { CapacitorConfig } from '@capacitor/cli'

const erpUrl = new URL(process.env.TH_SCANNER_ERP_URL || 'http://100.90.206.111:3001')
if (!['http:', 'https:'].includes(erpUrl.protocol) || erpUrl.username || erpUrl.password) {
  throw new Error('TH_SCANNER_ERP_URL debe ser una URL HTTP(S) sin credenciales.')
}

const config: CapacitorConfig = {
  appId: 'cl.tecnicahidraulica.inventario',
  appName: 'TH Inventario',
  webDir: 'dist',
  server: {
    url: erpUrl.origin,
    appStartPath: '/?scanner=1&nativeScanner=1',
    cleartext: erpUrl.protocol === 'http:',
  },
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#f4f7fb',
  },
  plugins: {
    BluetoothLe: {
      displayStrings: {
        scanning: 'Buscando impresoras…',
        cancel: 'Cancelar',
        availableDevices: 'Impresoras disponibles',
        noDeviceFound: 'No se encontró la B1',
      },
    },
  },
}

export default config
