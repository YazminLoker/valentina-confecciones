const {
  app,
  BrowserWindow,
  Menu,
  shell,
  ipcMain,
  dialog
} = require('electron')

const path = require('path')
const fs = require('fs')
if (!app.isPackaged && fs.existsSync(path.join(__dirname, '.env'))) process.loadEnvFile(path.join(__dirname, '.env'))

// Keep the same data folder across development, installers and future versions.
app.setPath('userData', path.join(app.getPath('appData'), 'valentina-confecciones-desktop'))
if (!app.requestSingleInstanceLock()) app.quit()


const {
  initDatabase,
  getDatabase,
  closeDatabase,
  getDatabasePath
} = require('./database.cjs')

const dataConfig = require('./remote-client.cjs').loadConfig(app)
const remote = dataConfig.mode === 'cloud' ? require('./remote-client.cjs').createRemoteClient({
  apiUrl: dataConfig.apiUrl,
  journalPath: path.join(app.getPath('userData'), 'operaciones-pendientes.json'),
  notify: state => BrowserWindow.getAllWindows().forEach(w => w.webContents.send('cloud:status', state))
}) : null
const auth = require('./auth.cjs').createAuth(getDatabase)
const registerHandler = ipcMain.handle.bind(ipcMain)
ipcMain.handle = (channel, handler) => registerHandler(channel, (event, ...args) => {
  if (remote) {
    if (channel === 'lista-precios:exportar-pdf') return remote.invoke(event.sender.id, 'sync:estado').then(() => handler(event, ...args))
    if (channel === 'backup:restaurar') throw new Error('La restauración central se realiza desde el servidor para proteger a todas las computadoras. Consultá la guía de respaldo central.')
    if (channel === 'backup:crear') return (async () => {
      const backup = await remote.invoke(event.sender.id, channel)
      const target = await dialog.showSaveDialog({ title: 'Guardar copia central', defaultPath: 'valentina-central.json', filters: [{ name: 'Respaldo central', extensions: ['json'] }] })
      if (target.canceled || !target.filePath) return { success: false, canceled: true }
      await fs.promises.writeFile(target.filePath, JSON.stringify(backup))
      return { success: true, path: target.filePath }
    })()
    return remote.invoke(event.sender.id, channel, args[0])
  }
  auth.authorize(channel, event)
  if (channel.endsWith(':eliminar') && channel !== 'configuracion:eliminar' && args[0] && typeof args[0] === 'object') args[0] = args[0].id
  return handler(event, ...args)
})
auth.register(ipcMain)
registerHandler('sync:config', () => ({ mode: dataConfig.mode, apiUrl: dataConfig.apiUrl }))
registerHandler('sync:estado', event => remote ? remote.invoke(event.sender.id, 'sync:estado') : { revision: '0', database_id: 'local' })

const Database = require('better-sqlite3')

const isDev =
  !app.isPackaged

const windowIconPath =
  app.isPackaged
      ? path.join(
        process.resourcesPath,
        'assets',
        'icon.ico'
      )
    : path.join(
        __dirname,
        'build',
        'icon.ico'
      )

// ============================================================
// COPIAS DE SEGURIDAD
// ============================================================

ipcMain.handle(
  'backup:crear',
  async () => {
    const date = new Date()
      .toISOString()
      .slice(0, 10)

    const result =
      await dialog.showSaveDialog({
        title:
          'Guardar copia de seguridad',
        defaultPath:
          path.join(
            app.getPath('documents'),
            `Valentina-Confecciones-Backup-${date}.db`
          ),
        filters: [
          {
            name:
              'Base de datos SQLite',
            extensions: [
              'db'
            ]
          }
        ]
      })

    if (
      result.canceled ||
      !result.filePath
    ) {
      return {
        success: false,
        canceled: true
      }
    }

    await getDatabase().backup(
      result.filePath
    )

    return {
      success: true,
      path: result.filePath
    }
  }
)

ipcMain.handle(
  'backup:restaurar',
  async () => {
    const result =
      await dialog.showOpenDialog({
        title:
          'Seleccionar copia de seguridad',
        properties: [
          'openFile'
        ],
        filters: [
          {
            name:
              'Base de datos SQLite',
            extensions: [
              'db'
            ]
          }
        ]
      })

    if (
      result.canceled ||
      result.filePaths.length === 0
    ) {
      return {
        success: false,
        canceled: true
      }
    }

    const selectedPath =
      result.filePaths[0]
    const currentPath =
      getDatabasePath()

    if (
      path.resolve(selectedPath) ===
      path.resolve(currentPath)
    ) {
      throw new Error(
        'Seleccioná una copia de seguridad diferente de la base actual.'
      )
    }

    let validationDb

    try {
      validationDb =
        new Database(
          selectedPath,
          {
            readonly: true,
            fileMustExist: true
          }
        )

      const integrity =
        validationDb
          .pragma(
            'integrity_check',
            { simple: true }
          )

      if (integrity !== 'ok') {
        throw new Error(
          'La copia seleccionada está dañada.'
        )
      }

      const requiredTable =
        validationDb
          .prepare(`
            SELECT name
            FROM sqlite_master
            WHERE type = 'table'
              AND name = 'productos'
          `)
          .get()

      if (!requiredTable) {
        throw new Error(
          'El archivo no corresponde a Valentina Confecciones.'
        )
      }
    } finally {
      if (validationDb) {
        validationDb.close()
      }
    }

    const stamp = new Date()
      .toISOString()
      .replace(/[:.]/g, '-')
    const automaticBackup =
      path.join(
        path.dirname(currentPath),
        `antes-de-restaurar-${stamp}.db`
      )

    await getDatabase().backup(
      automaticBackup
    )

    closeDatabase()

    try {
      await fs.promises.copyFile(
        selectedPath,
        currentPath
      )

      for (const suffix of [
        '-wal',
        '-shm'
      ]) {
        await fs.promises.rm(
          `${currentPath}${suffix}`,
          { force: true }
        )
      }

      initDatabase()
    } catch (error) {
      await fs.promises.copyFile(
        automaticBackup,
        currentPath
      )

      initDatabase()
      throw error
    }

    return {
      success: true,
      automaticBackup
    }
  }
)

// ============================================================
// VENTANA PRINCIPAL
// ============================================================

function createWindow() {
  Menu.setApplicationMenu(null)
  const win =
    new BrowserWindow({
      width:
        1440,

      height:
        900,

      title:
        'Valentina Confecciones',

      icon:
        windowIconPath,

      minWidth:
        1100,

      minHeight:
        700,

      show:
        false,

      backgroundColor:
        '#f8fafc',

      webPreferences: {
        preload:
          path.join(
            __dirname,
            'preload.cjs'
          ),

        contextIsolation:
          true,

        nodeIntegration:
          false
      }
    })

  win.once(
    'ready-to-show',
    () =>
      win.show()
  )

  win.webContents
    .setWindowOpenHandler(
      ({ url }) => {
        shell.openExternal(
          url
        )

        return {
          action:
            'deny'
        }
      }
    )

  if (isDev) {
    win.loadURL(
      'http://localhost:5173'
    )
  } else {
    win.loadFile(
      path.join(
        __dirname,
        'dist',
        'index.html'
      )
    )
  }
}

// ============================================================
// PRODUCTOS
// ============================================================

// ------------------------------------------------------------
// OBTENER
// ------------------------------------------------------------

ipcMain.handle(
  'productos:obtener',
  () => {
    const db =
      getDatabase()

    return db
      .prepare(`
        SELECT *
        FROM productos
        WHERE activo = 1
        ORDER BY id DESC
      `)
      .all()
  }
)

// ------------------------------------------------------------
// CREAR
// ------------------------------------------------------------

ipcMain.handle(
  'productos:crear',
  (
    event,
    producto
  ) => {
    const db =
      getDatabase()

    const stmt =
      db.prepare(`
        INSERT INTO productos (
          nombre,
          descripcion,
          categoria,
          material,
          color,
          precio_sin_iva,
          iva_porcentaje,
          precio_con_iva,
          stock,
          activo,
          updated_at
        )
        VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP
        )
      `)

    const result =
      stmt.run(
        producto.nombre,
        producto.descripcion ||
          '',
        producto.categoria ||
          '',
        producto.material ||
          '',
        producto.color ||
          '',
        Number(
          producto.precio_sin_iva
        ) || 0,
        Number(
          producto.iva_porcentaje
        ) || 21,
        Number(
          producto.precio_con_iva
        ) || 0,
        Number(
          producto.stock
        ) || 0
      )

    return {
      success:
        true,

      id:
        Number(
          result.lastInsertRowid
        )
    }
  }
)

// ------------------------------------------------------------
// ACTUALIZAR
// ------------------------------------------------------------

ipcMain.handle(
  'productos:actualizar',
  (
    event,
    producto
  ) => {
    const db =
      getDatabase()

    const previous =
      db
        .prepare(`
          SELECT *
          FROM productos
          WHERE id = ?
        `)
        .get(
          producto.id
        )

    if (
      !previous
    ) {
      return {
        success:
          false
      }
    }

    const newPrice =
      Number(
        producto.precio_sin_iva
      ) || 0

    const oldPrice =
      Number(
        previous.precio_sin_iva
      ) || 0

    // Registrar historial si cambió
    if (
      oldPrice !==
        newPrice &&
      oldPrice > 0
    ) {
      const percentage =
        (
          (
            newPrice -
            oldPrice
          ) /
          oldPrice
        ) *
        100

      db
        .prepare(`
          INSERT INTO historial_precios (
            producto_id,
            producto_nombre,
            precio_anterior,
            precio_nuevo,
            porcentaje_cambio,
            usuario,
            fecha
          )
          VALUES (
            ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP
          )
        `)
        .run(
          producto.id,
          producto.nombre,
          oldPrice,
          newPrice,
          Number(
            percentage.toFixed(
              1
            )
          ),
          auth.requireUser(event).nombre
        )
    }

    const result =
      db
        .prepare(`
          UPDATE productos
          SET
            nombre = ?,
            descripcion = ?,
            categoria = ?,
            material = ?,
            color = ?,
            precio_sin_iva = ?,
            iva_porcentaje = ?,
            precio_con_iva = ?,
            stock = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `)
        .run(
          producto.nombre,
          producto.descripcion ||
            '',
          producto.categoria ||
            '',
          producto.material ||
            '',
          producto.color ||
            '',
          newPrice,
          Number(
            producto.iva_porcentaje
          ) || 21,
          Number(
            producto.precio_con_iva
          ) || 0,
          Number(
            producto.stock
          ) || 0,
          producto.id
        )

    return {
      success:
        result.changes >
        0
    }
  }
)

// ------------------------------------------------------------
// ELIMINAR LÓGICAMENTE
// ------------------------------------------------------------

ipcMain.handle(
  'productos:eliminar',
  (
    event,
    id
  ) => {
    const db =
      getDatabase()

    const result =
      db
        .prepare(`
          UPDATE productos
          SET
            activo = 0,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `)
        .run(
          id
        )

    return {
      success:
        result.changes >
        0
    }
  }
)

// ============================================================
// HISTORIAL DE PRECIOS
// ============================================================

ipcMain.handle(
  'historial-precios:obtener',
  () => {
    const db =
      getDatabase()

    return db
      .prepare(`
        SELECT *
        FROM historial_precios
        ORDER BY id DESC
      `)
      .all()
  }
)

// ============================================================
// CATEGORÍAS
// ============================================================

ipcMain.handle(
  'categorias:obtener',
  () => {
    const db =
      getDatabase()

    return db
      .prepare(`
        SELECT
          id,
          nombre
        FROM categorias
        WHERE activo = 1
        ORDER BY nombre
      `)
      .all()
  }
)

ipcMain.handle(
  'categorias:crear',
  (
    event,
    nombre
  ) => {
    const db =
      getDatabase()

    const result =
      db
        .prepare(`
          INSERT INTO categorias (
            nombre,
            activo
          )
          VALUES (?, 1)
        `)
        .run(
          nombre
        )

    return {
      success:
        true,

      id:
        Number(
          result.lastInsertRowid
        )
    }
  }
)

ipcMain.handle(
  'categorias:actualizar',
  (
    event,
    data
  ) => {
    const db =
      getDatabase()

    const result =
      db
        .prepare(`
          UPDATE categorias
          SET
            nombre = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `)
        .run(
          data.nombre,
          data.id
        )

    return {
      success:
        result.changes >
        0
    }
  }
)

ipcMain.handle(
  'categorias:eliminar',
  (
    event,
    id
  ) => {
    const db =
      getDatabase()

    const result =
      db
        .prepare(`
          UPDATE categorias
          SET activo = 0
          WHERE id = ?
        `)
        .run(
          id
        )

    return {
      success:
        result.changes >
        0
    }
  }
)

// ============================================================
// MATERIALES
// ============================================================

ipcMain.handle(
  'materiales:obtener',
  () => {
    const db =
      getDatabase()

    return db
      .prepare(`
        SELECT
          id,
          nombre
        FROM materiales
        WHERE activo = 1
        ORDER BY nombre
      `)
      .all()
  }
)

ipcMain.handle(
  'materiales:crear',
  (
    event,
    nombre
  ) => {
    const db =
      getDatabase()

    const result =
      db
        .prepare(`
          INSERT INTO materiales (
            nombre,
            activo
          )
          VALUES (?, 1)
        `)
        .run(
          nombre
        )

    return {
      success:
        true,

      id:
        Number(
          result.lastInsertRowid
        )
    }
  }
)

ipcMain.handle(
  'materiales:actualizar',
  (
    event,
    data
  ) => {
    const db =
      getDatabase()

    const result =
      db
        .prepare(`
          UPDATE materiales
          SET
            nombre = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `)
        .run(
          data.nombre,
          data.id
        )

    return {
      success:
        result.changes >
        0
    }
  }
)

ipcMain.handle(
  'materiales:eliminar',
  (
    event,
    id
  ) => {
    const db =
      getDatabase()

    const result =
      db
        .prepare(`
          UPDATE materiales
          SET activo = 0
          WHERE id = ?
        `)
        .run(
          id
        )

    return {
      success:
        result.changes >
        0
    }
  }
)

// ============================================================
// MÉTODOS DE PAGO
// ============================================================

ipcMain.handle(
  'metodos-pago:obtener',
  () => {
    const db =
      getDatabase()

    return db
      .prepare(`
        SELECT
          id,
          nombre
        FROM metodos_pago
        WHERE activo = 1
        ORDER BY nombre
      `)
      .all()
  }
)

// ============================================================
// MÉTODOS DE DESPACHO
// ============================================================

ipcMain.handle(
  'metodos-despacho:obtener',
  () => {
    const db =
      getDatabase()

    return db
      .prepare(`
        SELECT
          id,
          nombre
        FROM metodos_despacho
        WHERE activo = 1
        ORDER BY nombre
      `)
      .all()
  }
)

// ============================================================
// TIPOS DE VENTA
// ============================================================

ipcMain.handle(
  'tipos-venta:obtener',
  () => {
    const db =
      getDatabase()

    return db
      .prepare(`
        SELECT
          id,
          nombre
        FROM tipos_venta
        WHERE activo = 1
        ORDER BY nombre
      `)
      .all()
  }
)

// ============================================================
// PERSONALIZACIONES
// ============================================================

ipcMain.handle(
  'personalizaciones:obtener',
  () => {
    const db =
      getDatabase()

    const types =
      db
        .prepare(`
          SELECT
            id,
            nombre
          FROM tipos_personalizacion
          WHERE activo = 1
          ORDER BY id
        `)
        .all()

    return types.map(
      type => {
        const options =
          db
            .prepare(`
              SELECT
                id,
                tipo_id,
                nombre,
                precio_minorista,
                precio_mayorista
              FROM opciones_personalizacion
              WHERE tipo_id = ?
              AND activo = 1
              ORDER BY id
            `)
            .all(
              type.id
            )

        const logoExtra =
          db
            .prepare(`
              SELECT
                precio_minorista,
                precio_mayorista
              FROM precios_logo_extra
              WHERE tipo_id = ?
              AND activo = 1
            `)
            .get(
              type.id
            )

        return {
          id:
            type.id,

          nombre:
            type.nombre,

          opciones:
            options,

          logoExtra:
            logoExtra || {
              precio_minorista:
                0,

              precio_mayorista:
                0
            }
        }
      }
    )
  }
)

ipcMain.handle(
  'personalizaciones:actualizar-precio',
  (
    event,
    data
  ) => {
    const db =
      getDatabase()

    const result =
      db
        .prepare(`
          UPDATE opciones_personalizacion
          SET
            precio_minorista = ?,
            precio_mayorista = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `)
        .run(
          Number(
            data.precio_minorista
          ) || 0,
          Number(
            data.precio_mayorista
          ) || 0,
          data.id
        )

    return {
      success:
        result.changes >
        0
    }
  }
)

ipcMain.handle(
  'personalizaciones:actualizar-logo-extra',
  (
    event,
    data
  ) => {
    const db =
      getDatabase()

    const result =
      db
        .prepare(`
          UPDATE precios_logo_extra
          SET
            precio_minorista = ?,
            precio_mayorista = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE tipo_id = ?
        `)
        .run(
          Number(
            data.precio_minorista
          ) || 0,
          Number(
            data.precio_mayorista
          ) || 0,
          data.tipo_id
        )

    return {
      success:
        result.changes >
        0
    }
  }
)

// ============================================================
// VENTAS
// ============================================================

// ------------------------------------------------------------
// OBTENER VENTAS + ITEMS
// ------------------------------------------------------------

ipcMain.handle(
  'ventas:obtener',
  () => {
    const db =
      getDatabase()

    const sales =
      db
        .prepare(`
          SELECT *, CAST(cliente_id AS INTEGER) AS cliente_id
          FROM ventas
          ORDER BY
            fecha DESC,
            id DESC
        `)
        .all()

    const getItems =
      db.prepare(`
        SELECT *, COALESCE(catalogo_ref, producto_id) AS producto_id
        FROM venta_items
        WHERE venta_id = ?
        ORDER BY id
      `)

    return sales.map(
      sale => ({
        ...sale,

        items:
          getItems.all(
            sale.id
          )
      })
    )
  }
)

// ------------------------------------------------------------
// CREAR VENTA
// ------------------------------------------------------------

ipcMain.handle(
  'ventas:crear',
  (
    event,
    sale
  ) => {
    const db =
      getDatabase()

    const transaction =
      db.transaction(
        venta => {
          venta.cliente_id = require('./client-links.cjs').resolveSaleClient(db, venta)
          const result =
            db
              .prepare(`
                INSERT INTO ventas (
                  fecha,
                  cliente_id,
                  cliente_nombre,
                  nombre_empresa,
                  vendedor,
                  tipo_venta,
                  numero_factura,
                  subtotal,
                  iva,
                  total,
                  anticipo,
                  deuda,
                  estado,
                  estado_despacho,
                  metodo_despacho,
                  metodo_pago,
                  observaciones,
                  updated_at
                )
                VALUES (
                  ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP
                )
              `)
              .run(
                venta.fecha,
                venta.cliente_id ||
                  null,
                venta.cliente_nombre ||
                  '',
                venta.nombre_empresa ||
                  '',
                venta.vendedor ||
                  '',
                venta.tipo_venta ||
                  '',
                venta.numero_factura ||
                  '',
                Number(
                  venta.subtotal
                ) || 0,
                Number(
                  venta.iva
                ) || 0,
                Number(
                  venta.total
                ) || 0,
                Number(
                  venta.anticipo
                ) || 0,
                Number(
                  venta.deuda
                ) || 0,
                venta.estado ||
                  'Pendiente',
                venta.estado_despacho ||
                  'Pendiente',
                venta.metodo_despacho ||
                  '',
                venta.metodo_pago ||
                  '',
                venta.observaciones ||
                  ''
              )

          const ventaId =
            Number(
              result.lastInsertRowid
            )

          const insertItem =
            db.prepare(`
              INSERT INTO venta_items (
                venta_id,
                producto_id,
                catalogo_ref,
                producto_nombre,
                categoria,
                material,
                color,
                tipo_personalizacion,
                ubicacion_personalizacion,
                logos_extra,
                precio_prenda,
                precio_personalizacion,
                precio_logos_extra,
                cantidad,
                precio_unitario_sin_iva,
                iva_porcentaje,
                precio_unitario_final,
                subtotal
              )
              VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
              )
            `)

          for (
            const item
            of venta.items ||
              []
          ) {
            insertItem.run(
              ventaId,
              String(item.producto_id || '').startsWith('lista:') ? null : (item.producto_id || null),
              String(item.producto_id || '').startsWith('lista:') ? item.producto_id : null,
              item.producto_nombre ||
                '',
              item.categoria ||
                '',
              item.material ||
                '',
              item.color ||
                '',
              item.tipo_personalizacion ||
                'Sin personalización',
              item.ubicacion_personalizacion ||
                'Corazón',
              Number(
                item.logos_extra
              ) || 0,
              Number(
                item.precio_prenda
              ) || 0,
              Number(
                item.precio_personalizacion
              ) || 0,
              Number(
                item.precio_logos_extra
              ) || 0,
              Number(
                item.cantidad
              ) || 1,
              Number(
                item.precio_unitario_sin_iva
              ) || 0,
              Number(
                item.iva_porcentaje
              ) || 21,
              Number(
                item.precio_unitario_final
              ) || 0,
              Number(
                item.subtotal
              ) || 0
            )
          }

          return ventaId
        }
      )

    const id =
      transaction(
        sale
      )

    return {
      success:
        true,

      id,
      cliente_id: sale.cliente_id
    }
  }
)

// ------------------------------------------------------------
// ACTUALIZAR VENTA
// ------------------------------------------------------------

ipcMain.handle(
  'ventas:actualizar',
  (
    event,
    sale
  ) => {
    const db =
      getDatabase()

    const transaction =
      db.transaction(
        venta => {
          venta.cliente_id = require('./client-links.cjs').resolveSaleClient(db, venta)
          const result =
            db
              .prepare(`
                UPDATE ventas
                SET
                  fecha = ?,
                  cliente_id = ?,
                  cliente_nombre = ?,
                  nombre_empresa = ?,
                  vendedor = ?,
                  tipo_venta = ?,
                  numero_factura = ?,
                  subtotal = ?,
                  iva = ?,
                  total = ?,
                  anticipo = ?,
                  deuda = ?,
                  estado = ?,
                  estado_despacho = ?,
                  metodo_despacho = ?,
                  metodo_pago = ?,
                  observaciones = ?,
                  updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
              `)
              .run(
                venta.fecha,
                venta.cliente_id ||
                  null,
                venta.cliente_nombre ||
                  '',
                venta.nombre_empresa ||
                  '',
                venta.vendedor ||
                  '',
                venta.tipo_venta ||
                  '',
                venta.numero_factura ||
                  '',
                Number(
                  venta.subtotal
                ) || 0,
                Number(
                  venta.iva
                ) || 0,
                Number(
                  venta.total
                ) || 0,
                Number(
                  venta.anticipo
                ) || 0,
                Number(
                  venta.deuda
                ) || 0,
                venta.estado ||
                  'Pendiente',
                venta.estado_despacho ||
                  'Pendiente',
                venta.metodo_despacho ||
                  '',
                venta.metodo_pago ||
                  '',
                venta.observaciones ||
                  '',
                venta.id
              )

          if (
            result.changes ===
            0
          ) {
            throw new Error(
              'Venta no encontrada'
            )
          }

          db
            .prepare(`
              DELETE FROM venta_items
              WHERE venta_id = ?
            `)
            .run(
              venta.id
            )

          const insertItem =
            db.prepare(`
              INSERT INTO venta_items (
                venta_id,
                producto_id,
                catalogo_ref,
                producto_nombre,
                categoria,
                material,
                color,
                tipo_personalizacion,
                ubicacion_personalizacion,
                logos_extra,
                precio_prenda,
                precio_personalizacion,
                precio_logos_extra,
                cantidad,
                precio_unitario_sin_iva,
                iva_porcentaje,
                precio_unitario_final,
                subtotal
              )
              VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
              )
            `)

          for (
            const item
            of venta.items ||
              []
          ) {
            insertItem.run(
              venta.id,
              String(item.producto_id || '').startsWith('lista:') ? null : (item.producto_id || null),
              String(item.producto_id || '').startsWith('lista:') ? item.producto_id : null,
              item.producto_nombre ||
                '',
              item.categoria ||
                '',
              item.material ||
                '',
              item.color ||
                '',
              item.tipo_personalizacion ||
                'Sin personalización',
              item.ubicacion_personalizacion ||
                'Corazón',
              Number(
                item.logos_extra
              ) || 0,
              Number(
                item.precio_prenda
              ) || 0,
              Number(
                item.precio_personalizacion
              ) || 0,
              Number(
                item.precio_logos_extra
              ) || 0,
              Number(
                item.cantidad
              ) || 1,
              Number(
                item.precio_unitario_sin_iva
              ) || 0,
              Number(
                item.iva_porcentaje
              ) || 21,
              Number(
                item.precio_unitario_final
              ) || 0,
              Number(
                item.subtotal
              ) || 0
            )
          }
        }
      )

    transaction(
      sale
    )

    return {
      success:
        true,
      cliente_id: sale.cliente_id
    }
  }
)

// ------------------------------------------------------------
// ELIMINAR VENTA
// ------------------------------------------------------------

ipcMain.handle(
  'ventas:eliminar',
  (
    event,
    id
  ) => {
    const db =
      getDatabase()

    const result =
      db
        .prepare(`
          DELETE FROM ventas
          WHERE id = ?
        `)
        .run(
          id
        )

    return {
      success:
        result.changes >
        0
    }
  }
)

// ============================================================
// DATOS DE LA EMPRESA
// ============================================================

ipcMain.handle(
  'empresa:obtener',
  () => {
    const db = getDatabase()

    const empresa = db
      .prepare(`
        SELECT
          nombre,
          cuit,
          direccion,
          telefono,
          logo
        FROM empresa_config
        WHERE id = 1
      `)
      .get()

    return empresa || {
      nombre: 'Valentina Confecciones',
      cuit: '',
      direccion: '',
      telefono: '',
      logo: ''
    }
  }
)

ipcMain.handle(
  'empresa:guardar',
  (event, empresa) => {
    const db = getDatabase()

    const nombre =
      String(empresa?.nombre || '').trim() ||
      'Valentina Confecciones'

    const cuit =
      String(empresa?.cuit || '').trim()

    const direccion =
      String(empresa?.direccion || '').trim()

    const telefono =
      String(empresa?.telefono || '').trim()

    const logo =
      typeof empresa?.logo === 'string'
        ? empresa.logo
        : ''

    db.prepare(`
      INSERT INTO empresa_config (
        id,
        nombre,
        cuit,
        direccion,
        telefono,
        logo,
        updated_at
      )
      VALUES (
        1, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP
      )

      ON CONFLICT(id) DO UPDATE SET
        nombre = excluded.nombre,
        cuit = excluded.cuit,
        direccion = excluded.direccion,
        telefono = excluded.telefono,
        logo = excluded.logo,
        updated_at = CURRENT_TIMESTAMP
    `).run(
      nombre,
      cuit,
      direccion,
      telefono,
      logo
    )

    return {
      success: true
    }
  }
)

// ============================================================
// CONFIGURACIÓN GENERAL
// ============================================================

const CONFIG_TABLES = {
  categoriasMovimientos: 'categorias_movimientos',
  categorias:
    'categorias',
  materiales:
    'materiales',
  metodosPago:
    'metodos_pago',
  metodosDespacho:
    'metodos_despacho',
  tiposVenta:
    'tipos_venta',
  iva:
    'porcentajes_iva',
  estadosVenta:
    'estados_venta'
}

function getConfigTable(
  group
) {
  const table =
    CONFIG_TABLES[group]

  if (!table) {
    throw new Error(
      'Grupo de configuración inválido.'
    )
  }

  return table
}

ipcMain.handle(
  'configuracion:listar',
  (
    event,
    group
  ) => {
    const db =
      getDatabase()

    const table =
      getConfigTable(
        group
      )

    const fields =
      group === 'iva'
        ? 'id, nombre, valor, activo'
        : 'id, nombre, activo'

    return db
      .prepare(`
        SELECT ${fields}
        FROM ${table}
        ORDER BY nombre COLLATE NOCASE
      `)
      .all()
  }
)

ipcMain.handle(
  'configuracion:crear',
  (
    event,
    data
  ) => {
    const db =
      getDatabase()

    if (['metodosPago', 'categoriasMovimientos'].includes(data.group)) return require('./shared-options.cjs').changeOption(db, 'crear', data)

    const table =
      getConfigTable(
        data.group
      )

    const result =
      data.group === 'iva'
        ? db
            .prepare(`
              INSERT INTO ${table} (
                nombre,
                valor,
                activo
              )
              VALUES (?, ?, ?)
            `)
            .run(
              data.nombre.trim(),
              Number(data.valor) || 0,
              data.activo === 0 ? 0 : 1
            )
        : db
            .prepare(`
              INSERT INTO ${table} (
                nombre,
                activo
              )
              VALUES (?, ?)
            `)
            .run(
              data.nombre.trim(),
              data.activo === 0 ? 0 : 1
            )

    return {
      success:
        true,
      id:
        Number(
          result.lastInsertRowid
        )
    }
  }
)

ipcMain.handle(
  'configuracion:actualizar',
  (
    event,
    data
  ) => {
    const db =
      getDatabase()

    if (['metodosPago', 'categoriasMovimientos'].includes(data.group)) return require('./shared-options.cjs').changeOption(db, 'actualizar', data)

    const table =
      getConfigTable(
        data.group
      )

    const result =
      data.group === 'iva'
        ? db
            .prepare(`
              UPDATE ${table}
              SET
                nombre = ?,
                valor = ?,
                activo = ?,
                updated_at = CURRENT_TIMESTAMP
              WHERE id = ?
            `)
            .run(
              data.nombre.trim(),
              Number(data.valor) || 0,
              data.activo === 0 ? 0 : 1,
              data.id
            )
        : db
            .prepare(`
              UPDATE ${table}
              SET
                nombre = ?,
                activo = ?,
                updated_at = CURRENT_TIMESTAMP
              WHERE id = ?
            `)
            .run(
              data.nombre.trim(),
              data.activo === 0 ? 0 : 1,
              data.id
            )

    return {
      success:
        result.changes > 0
    }
  }
)

ipcMain.handle(
  'configuracion:eliminar',
  (
    event,
    data
  ) => {
    const db =
      getDatabase()

    if (['metodosPago', 'categoriasMovimientos'].includes(data.group)) return require('./shared-options.cjs').changeOption(db, 'eliminar', data)

    const table =
      getConfigTable(
        data.group
      )

    const result =
      db
        .prepare(`
          DELETE FROM ${table}
          WHERE id = ?
        `)
        .run(
          data.id
        )

    return {
      success:
        result.changes > 0
    }
  }
)

// ============================================================
// INGRESOS Y EGRESOS
// ============================================================

ipcMain.handle(
  'movimientos:obtener',
  () => {
    const db =
      getDatabase()

    return db.prepare(`
      SELECT id, fecha, tipo, concepto, categoria, metodo_pago, monto, descripcion, NULL AS venta_id
      FROM movimientos
      UNION ALL
      SELECT 'venta:' || id, fecha, 'Ingreso',
        'Venta #' || id || ' · ' || COALESCE(NULLIF(cliente_nombre, ''), 'Consumidor final') ||
        CASE WHEN COALESCE(nombre_empresa, '') <> '' THEN ' · ' || nombre_empresa ELSE '' END,
        COALESCE((SELECT nombre FROM categorias_movimientos WHERE origen='ventas' LIMIT 1), 'Ventas'),
        COALESCE(metodo_pago, ''), COALESCE(total, 0),
        'Importe total de venta. Anticipo: ' || COALESCE(anticipo, 0) || '. Saldo pendiente: ' || COALESCE(deuda, 0), id
      FROM ventas WHERE COALESCE(estado, '') <> 'Cancelada'
      ORDER BY fecha DESC, id DESC
    `).all()
  }
)

ipcMain.handle(
  'movimientos:crear',
  (
    event,
    movimiento
  ) => {
    const db =
      getDatabase()

    const result =
      db
        .prepare(`
          INSERT INTO movimientos (
            fecha,
            tipo,
            concepto,
            categoria,
            metodo_pago,
            monto,
            descripcion,
            updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `)
        .run(
          movimiento.fecha,
          movimiento.tipo,
          movimiento.concepto.trim(),
          movimiento.categoria || '',
          movimiento.metodo_pago || '',
          Number(
            movimiento.monto
          ) || 0,
          movimiento.descripcion || ''
        )

    return {
      success:
        true,

      id:
        Number(
          result.lastInsertRowid
        )
    }
  }
)

ipcMain.handle('movimientos:actualizar', (event, movimiento) => {
  const db = getDatabase()
  const amount = Number(movimiento.monto)
  if (!movimiento.fecha || !String(movimiento.concepto || '').trim() || !['Ingreso', 'Egreso'].includes(movimiento.tipo) || !Number.isFinite(amount) || amount <= 0) {
    throw new Error('Revisá la fecha, el concepto y el importe del movimiento.')
  }
  const result = db.prepare(`UPDATE movimientos SET fecha=?, tipo=?, concepto=?, categoria=?, metodo_pago=?, monto=?, descripcion=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
    .run(movimiento.fecha, movimiento.tipo, movimiento.concepto.trim(), movimiento.categoria || '', movimiento.metodo_pago || '', amount, movimiento.descripcion || '', movimiento.id)
  if (!result.changes) throw new Error('El movimiento ya no existe. Volvé a cargar la lista.')
  return { success: true, id: Number(movimiento.id) }
})

ipcMain.handle(
  'movimientos:eliminar',
  (
    event,
    id
  ) => {
    const db =
      getDatabase()

    const result =
      db
        .prepare(`
          DELETE FROM movimientos
          WHERE id = ?
        `)
        .run(
          id
        )

    return {
      success:
        result.changes >
        0
    }
  }
)

// ============================================================
// CLIENTES / EMPRESAS
// ============================================================

ipcMain.handle(
  'clientes:obtener',
  () => {
    const db =
      getDatabase()

    return db
      .prepare(`
        SELECT
          c.*,
          COUNT(v.id) AS ventas_count,
          COALESCE(SUM(v.total), 0) AS total_comprado,
          COALESCE(SUM(v.deuda), 0) AS deuda_total
        FROM clientes c
        LEFT JOIN ventas v
          ON v.cliente_id = c.id AND v.estado != 'Cancelada'
        GROUP BY c.id
        ORDER BY c.nombre COLLATE NOCASE
      `)
      .all()
  }
)

ipcMain.handle(
  'clientes:crear',
  (
    event,
    cliente
  ) => {
    const db =
      getDatabase()

    const { normalized } = require('./client-links.cjs')
    const duplicate = db.prepare('SELECT id, nombre, empresa FROM clientes').all().find(c =>
      String(c.id) !== String(cliente.id || '') && normalized(c.nombre) === normalized(cliente.nombre) && normalized(c.empresa) === normalized(cliente.empresa))
    if (duplicate) throw new Error('Ya existe ese cliente con esa empresa. Seleccionalo desde la lista.')
    const result =
      db
        .prepare(`
          INSERT INTO clientes (
            nombre,
            empresa,
            telefono,
            email,
            cuit,
            provincia,
            activo,
            updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
        `).run(
          cliente.nombre.trim(),
          cliente.empresa || '',
          cliente.telefono || '',
          cliente.email || '',
          cliente.cuit || '',
          cliente.provincia || '',
        )

    return {
      success:
        true,

      id:
        Number(
          result.lastInsertRowid
        )
    }
  }
)

ipcMain.handle(
  'clientes:actualizar',
  (
    event,
    cliente
  ) => {
    const db =
      getDatabase()

    return db.transaction(() => {
    const { normalized } = require('./client-links.cjs')
    const duplicate = db.prepare('SELECT id, nombre, empresa FROM clientes').all().find(c =>
      String(c.id) !== String(cliente.id || '') && normalized(c.nombre) === normalized(cliente.nombre) && normalized(c.empresa) === normalized(cliente.empresa))
    if (duplicate) throw new Error('Ya existe ese cliente con esa empresa. Seleccionalo desde la lista.')
    const result =
      db
        .prepare(`
          UPDATE clientes
          SET
            nombre = ?,
            empresa = ?,
            telefono = ?,
            email = ?,
            cuit = ?,
            provincia = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `)
        .run(
          cliente.nombre.trim(),
          cliente.empresa || '',
          cliente.telefono || '',
          cliente.email || '',
          cliente.cuit || '',
          cliente.provincia || '',
          cliente.id
        )

    if (result.changes) db.prepare('UPDATE ventas SET cliente_nombre=?, nombre_empresa=? WHERE cliente_id=?').run(cliente.nombre.trim(), cliente.empresa || '', cliente.id)
    return {
      success:
        result.changes >
        0
    }
    })()
  }
)

ipcMain.handle(
  'clientes:eliminar',
  (
    event,
    id
  ) => {
    const db =
      getDatabase()

    if (db.prepare('SELECT id FROM ventas WHERE cliente_id=? LIMIT 1').get(id)) throw new Error('Este cliente tiene ventas asociadas. Conservá su ficha para mantener el historial.')

    const result =
      db
        .prepare(`
          DELETE FROM clientes
          WHERE id = ?
        `)
        .run(
          id
        )

    return {
      success:
        result.changes >
        0
    }
  }
)

// ============================================================
// LISTA DE PRECIOS
// ============================================================

ipcMain.handle(
  'lista-precios:obtener',
  () => {
    const db =
      getDatabase()

    const row =
      db
        .prepare(`
          SELECT
            categorias_json,
            productos_json,
            precios_json
          FROM lista_precios_config
          WHERE id = 1
        `)
        .get()

    if (!row) {
      return null
    }

    try {
      return {
        categorias:
          JSON.parse(
            row.categorias_json
          ),

        productos:
          JSON.parse(
            row.productos_json
          ),

        precios:
          JSON.parse(
            row.precios_json
          )
      }
    } catch (error) {
      console.error(
        'Error leyendo la lista de precios:',
        error
      )

      return null
    }
  }
)

ipcMain.handle(
  'lista-precios:guardar',
  (
    event,
    data
  ) => {
    const db =
      getDatabase()

    db
      .prepare(`
        INSERT INTO lista_precios_config (
          id,
          categorias_json,
          productos_json,
          precios_json,
          updated_at
        )
        VALUES (
          1, ?, ?, ?, CURRENT_TIMESTAMP
        )
        ON CONFLICT(id) DO UPDATE SET
          categorias_json = excluded.categorias_json,
          productos_json = excluded.productos_json,
          precios_json = excluded.precios_json,
          updated_at = CURRENT_TIMESTAMP
      `)
      .run(
        JSON.stringify(
          Array.isArray(
            data?.categorias
          )
            ? data.categorias
            : []
        ),

        JSON.stringify(
          data?.productos &&
          typeof data.productos ===
            'object'
            ? data.productos
            : {}
        ),

        JSON.stringify(
          data?.precios &&
          typeof data.precios ===
            'object'
            ? data.precios
            : {}
        )
      )

    return {
      success:
        true
    }
  }
)

ipcMain.handle(
  'lista-precios:exportar-pdf',
  async (
    event,
    data
  ) => {
    const mode =
      data?.modo ===
        'MAYORISTA'
        ? 'MAYORISTA'
        : 'MINORISTA'

    const categories =
      Array.isArray(
        data?.categorias
      )
        ? data.categorias
        : []

    const productsByCategory =
      data?.productos ||
      {}

    const prices =
      data?.precios ||
      {}

    const escapeHtml = value =>
      String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;')

    const parsePrice = value =>
      Number(
        String(value || '')
          .trim()
          .replace(/\s/g, '')
          .replace(/\$/g, '')
          .replace(',', '.')
      ) || 0

    const formatPrice = value =>
      value !== null
        ? new Intl.NumberFormat(
            'es-AR',
            {
              style:
                'currency',
              currency:
                'ARS',
              maximumFractionDigits:
                2
            }
          ).format(value)
        : '—'

    const makeKey = (
      category,
      product,
      technique
    ) =>
      `${category}|${product}|${technique}|${technique === 'LISO' ? 'UNITARIO' : mode}`

    const sections =
      categories
        .map(
          category => {
            const products =
              Array.isArray(
                productsByCategory[
                  category
                ]
              )
                ? productsByCategory[
                    category
                  ]
                : []

            if (
              products.length ===
              0
            ) {
              return ''
            }

            const techniques = category === 'PRODUCTOS LISOS' ? ['LISO'] : ['DTF', 'BORDADO']
            const rows = products.map(product => `<tr><td class="product">${escapeHtml(product)}</td>${techniques.map(technique => {
              const raw = prices[makeKey(category, product, technique)]
              const final = raw === undefined || String(raw).trim() === '' ? null : Math.round(parsePrice(raw) * 1.21 * 100) / 100
              return `<td class="final">${formatPrice(final)}</td>`
            }).join('')}</tr>`).join('')

            return `
              <section>
                <h2>${escapeHtml(category)}</h2>
                <table>
                  <thead>
                    <tr>
                      <th class="product-header">Producto</th>
                      ${techniques.map(t => `<th>${t === 'LISO' ? 'Liso unitario' : t}</th>`).join('')}
                    </tr>
                  </thead>
                  <tbody>${rows}</tbody>
                </table>
              </section>
            `
          }
        )
        .join('')

    const html = `
      <!doctype html>
      <html lang="es">
        <head>
          <meta charset="UTF-8">
          <style>
            @page { size: A4 landscape; margin: 12mm; }
            * { box-sizing: border-box; }
            body { margin: 0; color: #1E1535; font-family: Arial, sans-serif; font-size: 9px; }
            header { margin-bottom: 18px; border-bottom: 2px solid #8B5CF6; padding-bottom: 10px; }
            h1 { margin: 0 0 4px; color: #6D28D9; font-size: 22px; }
            .subtitle { color: #6B5E8E; font-size: 11px; }
            .badge { display: inline-block; margin-top: 8px; padding: 5px 12px; border-radius: 999px; color: #FFFFFF; background: #8B5CF6; font-size: 10px; font-weight: bold; }
            section { break-inside: avoid; margin-bottom: 18px; }
            h2 { margin: 0; padding: 6px 10px; color: #6D28D9; background: #EDE9FE; font-size: 12px; border: 1px solid #DDD6FE; border-bottom: none; }
            table { width: 100%; border-collapse: collapse; table-layout: fixed; }
            th, td { border: 1px solid #DDD6FE; padding: 6px 7px; text-align: right; vertical-align: middle; }
            th { color: #6D28D9; background: #F5F3FF; text-transform: uppercase; font-size: 8px; }
            td { color: #6B5E8E; }
            tr:nth-child(even) td { background: #FDFCFF; }
            .product-header, .product { width: 64%; text-align: left; }
            .product { color: #1E1535; font-weight: 600; }
            .final { color: #6D28D9; font-weight: bold; }
            footer { margin-top: 14px; color: #9B8EBB; font-size: 8px; text-align: center; }
          </style>
        </head>
        <body>
          <header>
            <h1>Valentina Confecciones</h1>
            <div class="badge">${mode}</div>
          </header>
          ${sections}
          <footer>Precio final por unidad con IVA del 21%. Las prendas personalizadas incluyen la personalización indicada. Lisos: tarifa única. — indica precio sin cargar.</footer>
        </body>
      </html>
    `

    const pdfWindow =
      new BrowserWindow({
        show:
          false,
        webPreferences: {
          sandbox:
            true,
          contextIsolation:
            true
        }
      })

    try {
      await pdfWindow.loadURL(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      )

      const pdf =
        await pdfWindow
          .webContents
          .printToPDF({
            printBackground:
              true,
            landscape:
              true,
            pageSize:
              'A4'
          })

      const result =
        await dialog.showSaveDialog({
          title:
            `Guardar lista de precios ${mode.toLowerCase()}`,
          defaultPath:
            path.join(
              app.getPath(
                'documents'
              ),
              `Lista-de-precios-${mode.toLowerCase()}.pdf`
            ),
          filters: [
            {
              name:
                'Documento PDF',
              extensions: [
                'pdf'
              ]
            }
          ]
        })

      if (
        result.canceled ||
        !result.filePath
      ) {
        return {
          success:
            false,
          canceled:
            true
        }
      }

      await fs.promises.writeFile(
        result.filePath,
        pdf
      )

      return {
        success:
          true,
        path:
          result.filePath
      }
    } finally {
      if (
        !pdfWindow.isDestroyed()
      ) {
        pdfWindow.close()
      }
    }
  }
)
// ============================================================
// INICIO DE ELECTRON
// ============================================================

app
  .whenReady()
  .then(
    () => {
      app.setAppUserModelId(
        'com.valentinaconfecciones.sistema'
      )

      if (!remote) initDatabase()

      createWindow()

      app.on(
        'activate',
        () => {
          if (
            BrowserWindow
              .getAllWindows()
              .length ===
            0
          ) {
            createWindow()
          }
        }
      )
    }
  )

// ============================================================
// CIERRE
// ============================================================

app.on(
  'window-all-closed',
  () => {
    if (
      process.platform !==
      'darwin'
    ) {
      app.quit()
    }
  }
)

app.on(
  'before-quit',
  () => {
    closeDatabase()
  }
)

// Usuarios y acceso: administración protegida por la sesión.
ipcMain.handle('usuarios:obtener', () => getDatabase().prepare(
  'SELECT id, nombre, email, cargo, activo, rol FROM usuarios ORDER BY nombre COLLATE NOCASE, id'
).all())

ipcMain.handle('usuarios:guardar', (event, data) => {
  const fail = error => ({ success: false, error })
  if (!data || typeof data !== 'object') return fail('Datos de usuario inválidos.')
  const nombre = typeof data.nombre === 'string' ? data.nombre.trim() : ''
  const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : ''
  const cargo = typeof data.cargo === 'string' ? data.cargo.trim() : ''
  if (!nombre || nombre.length > 120) return fail('Ingresá un nombre de hasta 120 caracteres.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return fail('Ingresá un correo electrónico válido.')
  if (cargo.length > 80) return fail('El cargo debe tener hasta 80 caracteres.')
  if (data.activo !== 0 && data.activo !== 1) return fail('Estado inválido.')
  if (data.id !== undefined && (!Number.isSafeInteger(data.id) || data.id <= 0)) return fail('Usuario inválido.')
  try {
    const db = getDatabase()
    return db.transaction(() => {
      if (data.id !== undefined && !db.prepare('SELECT id FROM usuarios WHERE id = ?').get(data.id)) return fail('El usuario ya no existe. Actualizá la lista.')
      if (db.prepare('SELECT id FROM usuarios WHERE email = ? AND id != ?').get(email, data.id ?? 0)) return fail('Ya existe un usuario con ese correo electrónico.')
      const rol = data.rol
      if (!['administrador', 'operador'].includes(rol)) return fail('Seleccioná un permiso válido.')
      const old = data.id ? db.prepare('SELECT * FROM usuarios WHERE id=?').get(data.id) : null
      if (data.id === auth.requireUser(event).id && (!data.activo || rol !== 'administrador')) return fail('No podés desactivar ni quitar permisos a tu propia cuenta.')
      if (old?.rol === 'administrador' && old.activo && (!data.activo || rol !== 'administrador') && db.prepare("SELECT COUNT(*) n FROM usuarios WHERE rol='administrador' AND activo=1 AND password_hash IS NOT NULL").get().n <= 1) return fail('Debe quedar un administrador activo.')
      let hash = old?.password_hash || null
      if (data.password) hash = require('./auth.cjs').hashPassword(data.password)
      if (!hash && data.activo) return fail('Asigná una contraseña para habilitar el acceso.')
      let id = data.id
      if (id === undefined) {
        id = Number(db.prepare('INSERT INTO usuarios (nombre, email, cargo, activo) VALUES (?, ?, ?, ?)').run(nombre, email, cargo, data.activo).lastInsertRowid)
      } else {
        db.prepare('UPDATE usuarios SET nombre = ?, email = ?, cargo = ?, activo = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(nombre, email, cargo, data.activo, id)
      }
      db.prepare('UPDATE usuarios SET rol=?,password_hash=? WHERE id=?').run(rol,hash,id)
      return { success: true, usuario: db.prepare('SELECT id, nombre, email, cargo, activo, rol FROM usuarios WHERE id = ?').get(id) }
    })()
  } catch (error) {
    console.error('Error guardando usuario:', error)
    return fail(error.message || 'No se pudo guardar el usuario. Intentá nuevamente.')
  }
})



