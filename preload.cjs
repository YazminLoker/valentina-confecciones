const {
  contextBridge,
  ipcRenderer
} = require('electron')

contextBridge.exposeInMainWorld(
  'electronAPI',
  {

    sync: {
      config: () => ipcRenderer.invoke('sync:config'),
      estado: () => ipcRenderer.invoke('sync:estado'),
      onStatus: callback => {
        const listener = (event, state) => callback(state)
        ipcRenderer.on('cloud:status', listener)
        return () => ipcRenderer.removeListener('cloud:status', listener)
      }
    },
    auth: {
      estado: () => ipcRenderer.invoke('auth:estado'),
      configurar: data => ipcRenderer.invoke('auth:configurar', data),
      ingresar: data => ipcRenderer.invoke('auth:ingresar', data),
      salir: () => ipcRenderer.invoke('auth:salir'),
      password: data => ipcRenderer.invoke('auth:password', data)
    },
    usuarios: {
      obtener: () => ipcRenderer.invoke('usuarios:obtener'),
      guardar: data => ipcRenderer.invoke('usuarios:guardar', data)
    },
    empresa: {
      obtener: () =>
        ipcRenderer.invoke(
          'empresa:obtener'
        ),

      guardar: data =>
        ipcRenderer.invoke(
          'empresa:guardar',
          data
        )
    },
    
    productos: {
      obtener: () => ipcRenderer.invoke('productos:obtener'),
      crear: producto => ipcRenderer.invoke('productos:crear', producto),
      actualizar: producto => ipcRenderer.invoke('productos:actualizar', producto),
      eliminar: id => ipcRenderer.invoke('productos:eliminar', id)
    },

    historialPrecios: {
      obtener: () => ipcRenderer.invoke('historial-precios:obtener')
    },

    categorias: {
      obtener: () => ipcRenderer.invoke('categorias:obtener'),
      crear: nombre => ipcRenderer.invoke('categorias:crear', nombre),
      actualizar: data => ipcRenderer.invoke('categorias:actualizar', data),
      eliminar: id => ipcRenderer.invoke('categorias:eliminar', id)
    },

    materiales: {
      obtener: () => ipcRenderer.invoke('materiales:obtener'),
      crear: nombre => ipcRenderer.invoke('materiales:crear', nombre),
      actualizar: data => ipcRenderer.invoke('materiales:actualizar', data),
      eliminar: id => ipcRenderer.invoke('materiales:eliminar', id)
    },

    metodosPago: {
      obtener: () => ipcRenderer.invoke('metodos-pago:obtener')
    },

    metodosDespacho: {
      obtener: () => ipcRenderer.invoke('metodos-despacho:obtener')
    },

    tiposVenta: {
      obtener: () => ipcRenderer.invoke('tipos-venta:obtener')
    },

    personalizaciones: {
      obtener: () => ipcRenderer.invoke('personalizaciones:obtener'),
      actualizarPrecio: data => ipcRenderer.invoke('personalizaciones:actualizar-precio', data),
      actualizarLogoExtra: data => ipcRenderer.invoke('personalizaciones:actualizar-logo-extra', data)
    },

    configuracion: {
      listar: group => ipcRenderer.invoke('configuracion:listar', group),
      crear: data => ipcRenderer.invoke('configuracion:crear', data),
      actualizar: data => ipcRenderer.invoke('configuracion:actualizar', data),
      eliminar: data => ipcRenderer.invoke('configuracion:eliminar', data)
    },

    backup: {
      crear: () => ipcRenderer.invoke('backup:crear'),
      restaurar: () => ipcRenderer.invoke('backup:restaurar')
    },

    movimientos: {
      obtener: () => ipcRenderer.invoke('movimientos:obtener'),
      crear: movimiento => ipcRenderer.invoke('movimientos:crear', movimiento),
      actualizar: movimiento => ipcRenderer.invoke('movimientos:actualizar', movimiento),
      eliminar: id => ipcRenderer.invoke('movimientos:eliminar', id)
    },

    clientes: {
      obtener: () => ipcRenderer.invoke('clientes:obtener'),
      crear: cliente => ipcRenderer.invoke('clientes:crear', cliente),
      actualizar: cliente => ipcRenderer.invoke('clientes:actualizar', cliente),
      eliminar: id => ipcRenderer.invoke('clientes:eliminar', id)
    },

    listaPrecios: {
      obtener: () => ipcRenderer.invoke('lista-precios:obtener'),
      guardar: data => ipcRenderer.invoke('lista-precios:guardar', data),
      exportarPdf: data => ipcRenderer.invoke('lista-precios:exportar-pdf', data)
    },

    ventas: {
      obtener: () => ipcRenderer.invoke('ventas:obtener'),
      crear: venta => ipcRenderer.invoke('ventas:crear', venta),
      actualizar: venta => ipcRenderer.invoke('ventas:actualizar', venta),
      eliminar: id => ipcRenderer.invoke('ventas:eliminar', id)
    }
  }
)
