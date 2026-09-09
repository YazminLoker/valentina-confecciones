export interface UsuarioDB {
  _version?: number
  rol: 'administrador' | 'operador'
  id: number
  nombre: string
  email: string
  cargo: string
  activo: number
}


declare global {
  interface Window {
    electronAPI: {

      sync: {
        config: () => Promise<{
          _version?: number; mode: string; apiUrl: string}>
        estado: () => Promise<{
          _version?: number; revision: string; database_id: string}>
        onStatus: (callback: (state: {online?: boolean; message?: string; changed?: boolean; sessionExpired?: boolean; conflict?: boolean}) => void) => () => void
      }
      auth: {
        estado: () => Promise<{
          _version?: number; usuario: UsuarioDB | null; configurar: boolean }>
        configurar: (data: {
          _version?: number; nombre: string; email: string; password: string}) => Promise<UsuarioDB>
        ingresar: (data: {
          _version?: number; email: string; password: string}) => Promise<UsuarioDB>
        salir: () => Promise<{
          _version?: number; success: boolean}>
        password: (data: {
          _version?: number; actual: string; password: string}) => Promise<{
          _version?: number; success: boolean}>
      }
      usuarios: {
        obtener: () => Promise<UsuarioDB[]>
        guardar: (data: Omit<UsuarioDB, 'id'> & { id?: number; password?: string }) => Promise<
          { success: true; usuario: UsuarioDB } | { success: false; error: string }
        >
      }
      empresa: {
        obtener: () => Promise<{
          _version?: number
          nombre: string
          cuit: string
          direccion: string
          telefono: string
          logo: string
        }>

        guardar: (data: {
          _version?: number
          nombre: string
          cuit: string
          direccion: string
          telefono: string
          logo: string
        }) => Promise<{
          _version?: number
          success: boolean
        }>
      }
      
      productos: {
        obtener: () => Promise<any[]>

        crear: (producto: {
          _version?: number
          nombre: string
          categoria: string
          material: string
          color: string
          descripcion?: string
          precio_sin_iva: number
          iva_porcentaje: number
          precio_con_iva: number
          stock: number
        }) => Promise<{
          _version?: number
          success: boolean
          id: number
        }>

        actualizar: (producto: {
          _version?: number
          id: number | string
          nombre: string
          categoria: string
          material: string
          color: string
          descripcion?: string
          precio_sin_iva: number
          iva_porcentaje: number
          precio_con_iva: number
          stock: number
        }) => Promise<{
          _version?: number
          success: boolean
        }>

        eliminar: (
          id: number | string | {id: number | string; _version?: number}
        ) => Promise<{
          _version?: number
          success: boolean
        }>
      }

      historialPrecios: {
        obtener: () => Promise<any[]>
      }

      categorias: {
        obtener: () => Promise<
          {
            id: number
            nombre: string
          }[]
        >

        crear: (
          nombre: string
        ) => Promise<{
          _version?: number
          success: boolean
          id?: number
        }>

        actualizar: (data: {
          _version?: number
          id: number
          nombre: string
        }) => Promise<{
          _version?: number
          success: boolean
        }>

        eliminar: (
          id: number | string | {id: number | string; _version?: number}
        ) => Promise<{
          _version?: number
          success: boolean
        }>
      }

      materiales: {
        obtener: () => Promise<
          {
            id: number
            nombre: string
          }[]
        >

        crear: (
          nombre: string
        ) => Promise<{
          _version?: number
          success: boolean
          id?: number
        }>

        actualizar: (data: {
          _version?: number
          id: number
          nombre: string
        }) => Promise<{
          _version?: number
          success: boolean
        }>

        eliminar: (
          id: number | string | {id: number | string; _version?: number}
        ) => Promise<{
          _version?: number
          success: boolean
        }>
      }

      metodosPago: {
        obtener: () => Promise<
          {
            id: number
            nombre: string
          }[]
        >
      }

      metodosDespacho: {
        obtener: () => Promise<
          {
            id: number
            nombre: string
          }[]
        >
      }

      tiposVenta: {
        obtener: () => Promise<
          {
            id: number
            nombre: string
          }[]
        >
      }

      personalizaciones: {
        obtener: () => Promise<
          {
            id: number
            nombre: string

            opciones: {
              id: number
              tipo_id: number
              nombre: string
              precio_minorista: number
              precio_mayorista: number
            }[]

            logoExtra: {
              precio_minorista: number
              precio_mayorista: number
            }
          }[]
        >

        actualizarPrecio: (data: {
          _version?: number
          id: number
          precio_minorista: number
          precio_mayorista: number
        }) => Promise<{
          _version?: number
          success: boolean
        }>

        actualizarLogoExtra: (data: {
          _version?: number
          tipo_id: number
          precio_minorista: number
          precio_mayorista: number
        }) => Promise<{
          _version?: number
          success: boolean
        }>
      }

      configuracion: {
        listar: (group: string) => Promise<{
          _version?: number
          id: number
          nombre: string
          valor?: number
          activo: number
        }[]>

        crear: (data: {
          _version?: number
          group: string
          nombre: string
          valor?: number
          activo: number
        }) => Promise<{
          _version?: number
          success: boolean
          id: number
        }>

        actualizar: (data: {
          _version?: number
          group: string
          id: number
          nombre: string
          valor?: number
          activo: number
        }) => Promise<{
          _version?: number
          success: boolean
        }>

        eliminar: (data: {
          _version?: number
          group: string
          id: number
        }) => Promise<{
          _version?: number
          success: boolean
        }>
      }

      backup: {
        crear: () => Promise<{
          _version?: number
          success: boolean
          canceled?: boolean
          path?: string
        }>

        restaurar: () => Promise<{
          _version?: number
          success: boolean
          canceled?: boolean
          automaticBackup?: string
        }>
      }

      movimientos: {
        obtener: () => Promise<any[]>

        crear: (movimiento: {
          _version?: number
          fecha: string
          tipo: 'Ingreso' | 'Egreso'
          concepto: string
          categoria: string
          metodo_pago: string
          monto: number
          descripcion: string
        }) => Promise<{
          _version?: number
          success: boolean
          id: number
        }>

        actualizar: (movimiento: {
          _version?: number
          id: number | string
          fecha: string
          tipo: 'Ingreso' | 'Egreso'
          concepto: string
          categoria: string
          metodo_pago: string
          monto: number
          descripcion: string
        }) => Promise<{
          _version?: number; success: boolean; id: number }>

        eliminar: (
          id: number | string | {id: number | string; _version?: number}
        ) => Promise<{
          _version?: number
          success: boolean
        }>
      }

      clientes: {
        obtener: () => Promise<any[]>

        crear: (cliente: {
          _version?: number
          nombre: string
          empresa: string
          telefono: string
          email: string
          cuit: string
          provincia: string
        }) => Promise<{
          _version?: number
          success: boolean
          id: number
        }>

        actualizar: (cliente: {
          _version?: number
          id: number | string
          nombre: string
          empresa: string
          telefono: string
          email: string
          cuit: string
          provincia: string
        }) => Promise<{
          _version?: number
          success: boolean
        }>

        eliminar: (
          id: number | string | {id: number | string; _version?: number}
        ) => Promise<{
          _version?: number
          success: boolean
        }>
      }

      listaPrecios: {
        obtener: () => Promise<{
          _version?: number
          categorias: string[]
          productos: Record<string, string[]>
          precios: Record<string, string>
        } | null>

        guardar: (data: {
          _version?: number
          categorias: string[]
          productos: Record<string, string[]>
          precios: Record<string, string>
        }) => Promise<{
          _version?: number
          success: boolean
        }>

        exportarPdf: (data: {
          _version?: number
          modo: 'MINORISTA' | 'MAYORISTA'
          categorias: string[]
          productos: Record<string, string[]>
          precios: Record<string, string>
        }) => Promise<{
          _version?: number
          success: boolean
          canceled?: boolean
          path?: string
        }>
      }
      ventas: {
        obtener: () => Promise<any[]>

        crear: (venta: {
          _version?: number
          fecha: string

          cliente_id: string
          cliente_nombre: string

          nombre_empresa: string
          vendedor: string

          tipo_venta: string
          numero_factura: string

          subtotal: number
          iva: number
          total: number

          anticipo: number
          deuda: number

          estado: string

          estado_despacho: string
          metodo_despacho: string

          metodo_pago: string
          observaciones: string

          items: {
            producto_id: string
            producto_nombre: string

            categoria: string
            material: string
            color: string

            tipo_personalizacion: string
            ubicacion_personalizacion: string

            logos_extra: number

            precio_prenda: number
            precio_personalizacion: number
            precio_logos_extra: number

            cantidad: number

            precio_unitario_sin_iva: number
            iva_porcentaje: number
            precio_unitario_final: number

            subtotal: number
          }[]
        }) => Promise<{
          _version?: number
          success: boolean
          cliente_id?: number | null
          id: number
        }>

        actualizar: (venta: {
          _version?: number
          id: number | string

          fecha: string

          cliente_id: string
          cliente_nombre: string

          nombre_empresa: string
          vendedor: string

          tipo_venta: string
          numero_factura: string

          subtotal: number
          iva: number
          total: number

          anticipo: number
          deuda: number

          estado: string

          estado_despacho: string
          metodo_despacho: string

          metodo_pago: string
          observaciones: string

          items: {
            producto_id: string
            producto_nombre: string

            categoria: string
            material: string
            color: string

            tipo_personalizacion: string
            ubicacion_personalizacion: string

            logos_extra: number

            precio_prenda: number
            precio_personalizacion: number
            precio_logos_extra: number

            cantidad: number

            precio_unitario_sin_iva: number
            iva_porcentaje: number
            precio_unitario_final: number

            subtotal: number
          }[]
        }) => Promise<{
          _version?: number
          success: boolean
          cliente_id?: number | null
        }>

        eliminar: (
          id: number | string | {id: number | string; _version?: number}
        ) => Promise<{
          _version?: number
          success: boolean
          cliente_id?: number | null
        }>
      }
    }
  }
}
