const Database = require('better-sqlite3')
const path = require('path')
const fs = require('fs')
const { app } = require('electron')

let db

function getDatabasePath() {
  return path.join(
    app.getPath('userData'),
    'valentina-confecciones.db'
  )
}

function initDatabase() {
  const dbPath = getDatabasePath()

  console.log('Base de datos:', dbPath)

  db = new Database(dbPath)

  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  // A consistent SQLite snapshot, including committed WAL data, before migrations.
  if (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='ventas'").get()) {
    const folder = path.join(path.dirname(dbPath), 'copias-automaticas')
    fs.mkdirSync(folder, { recursive: true })
    const version = require('./package.json').version
    const target = path.join(folder, `datos-${new Date().toISOString().slice(0, 10)}-v${version}.db`)
    if (!fs.existsSync(target)) db.prepare('VACUUM INTO ?').run(target)
  }


  // ============================================================
  // TABLAS PRINCIPALES
  // ============================================================

  db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      cargo TEXT NOT NULL DEFAULT '',
      activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    INSERT INTO usuarios (nombre, email, cargo, activo)
      SELECT 'Gabriel Vera', 'gabriel@valentinaconfecciones.com', 'Administrador', 1
      WHERE NOT EXISTS (SELECT 1 FROM usuarios);

    CREATE TABLE IF NOT EXISTS productos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      nombre TEXT NOT NULL,
      descripcion TEXT,

      categoria TEXT,
      material TEXT,
      color TEXT,

      precio_sin_iva REAL NOT NULL DEFAULT 0,
      iva_porcentaje REAL NOT NULL DEFAULT 21,
      precio_con_iva REAL NOT NULL DEFAULT 0,

      stock INTEGER NOT NULL DEFAULT 0,

      activo INTEGER NOT NULL DEFAULT 1,

      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      nombre TEXT NOT NULL,
      empresa TEXT,

      telefono TEXT,
      email TEXT,
      cuit TEXT,
      direccion TEXT,
      provincia TEXT,

      activo INTEGER NOT NULL DEFAULT 1,

      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS ventas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      fecha TEXT NOT NULL,

      cliente_id TEXT,
      cliente_nombre TEXT,

      nombre_empresa TEXT,
      vendedor TEXT,

      tipo_venta TEXT,
      numero_factura TEXT,

      subtotal REAL NOT NULL DEFAULT 0,
      iva REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,

      anticipo REAL NOT NULL DEFAULT 0,
      deuda REAL NOT NULL DEFAULT 0,

      estado TEXT NOT NULL DEFAULT 'Pendiente',

      estado_despacho TEXT NOT NULL DEFAULT 'Pendiente',
      metodo_despacho TEXT,

      metodo_pago TEXT,

      observaciones TEXT,

      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS venta_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      venta_id INTEGER NOT NULL,

      producto_id TEXT,
      producto_nombre TEXT,

      categoria TEXT,
      material TEXT,
      color TEXT,

      tipo_personalizacion TEXT,
      ubicacion_personalizacion TEXT,

      logos_extra INTEGER NOT NULL DEFAULT 0,

      precio_prenda REAL NOT NULL DEFAULT 0,
      precio_personalizacion REAL NOT NULL DEFAULT 0,
      precio_logos_extra REAL NOT NULL DEFAULT 0,

      cantidad INTEGER NOT NULL DEFAULT 1,

      precio_unitario_sin_iva REAL NOT NULL DEFAULT 0,
      iva_porcentaje REAL NOT NULL DEFAULT 21,
      precio_unitario_final REAL NOT NULL DEFAULT 0,

      subtotal REAL NOT NULL DEFAULT 0,

      FOREIGN KEY (venta_id)
        REFERENCES ventas(id)
        ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS movimientos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      fecha TEXT NOT NULL,

      tipo TEXT NOT NULL,
      concepto TEXT NOT NULL,

      categoria TEXT,
      metodo_pago TEXT,

      monto REAL NOT NULL DEFAULT 0,

      descripcion TEXT,

      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS historial_precios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      producto_id INTEGER,

      producto_nombre TEXT,

      precio_anterior REAL NOT NULL DEFAULT 0,
      precio_nuevo REAL NOT NULL DEFAULT 0,

      porcentaje_cambio REAL NOT NULL DEFAULT 0,

      usuario TEXT,

      fecha TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categorias (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      nombre TEXT NOT NULL UNIQUE,

      activo INTEGER NOT NULL DEFAULT 1,

      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS materiales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      nombre TEXT NOT NULL UNIQUE,

      activo INTEGER NOT NULL DEFAULT 1,

      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS metodos_pago (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      nombre TEXT NOT NULL UNIQUE,

      activo INTEGER NOT NULL DEFAULT 1,

      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS metodos_despacho (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      nombre TEXT NOT NULL UNIQUE,

      activo INTEGER NOT NULL DEFAULT 1,

      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tipos_venta (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      nombre TEXT NOT NULL UNIQUE,

      activo INTEGER NOT NULL DEFAULT 1,

      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tipos_personalizacion (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      nombre TEXT NOT NULL UNIQUE,

      activo INTEGER NOT NULL DEFAULT 1,

      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS opciones_personalizacion (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      tipo_id INTEGER NOT NULL,

      nombre TEXT NOT NULL,

      precio_minorista REAL NOT NULL DEFAULT 0,
      precio_mayorista REAL NOT NULL DEFAULT 0,

      activo INTEGER NOT NULL DEFAULT 1,

      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,

      FOREIGN KEY (tipo_id)
        REFERENCES tipos_personalizacion(id)
        ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS precios_logo_extra (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      tipo_id INTEGER NOT NULL UNIQUE,

      precio_minorista REAL NOT NULL DEFAULT 0,
      precio_mayorista REAL NOT NULL DEFAULT 0,

      activo INTEGER NOT NULL DEFAULT 1,

      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,

      FOREIGN KEY (tipo_id)
        REFERENCES tipos_personalizacion(id)
        ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS lista_precios_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),

      categorias_json TEXT NOT NULL DEFAULT '[]',
      productos_json TEXT NOT NULL DEFAULT '{}',
      precios_json TEXT NOT NULL DEFAULT '{}',

      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS empresa_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),

      nombre TEXT NOT NULL DEFAULT 'Valentina Confecciones',
      cuit TEXT DEFAULT '',
      direccion TEXT DEFAULT '',
      telefono TEXT DEFAULT '',
      logo TEXT DEFAULT '',

      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS porcentajes_iva (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL UNIQUE,
      valor REAL NOT NULL DEFAULT 21,
      activo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS estados_venta (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL UNIQUE,
      activo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `)

  // ============================================================
  // MIGRACIONES DE COLUMNAS
  // ============================================================

  // Older installations use different sale/item column names. CREATE TABLE IF
  // NOT EXISTS does not upgrade those tables. Add and backfill without rebuilding.
  db.transaction(() => {
    const upgrade = (table, columns) => {
      const existing = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name))
      for (const [column, definition, legacy] of columns) {
        if (existing.has(column)) continue
        addColumnIfMissing(table, column, definition)
        if (legacy && existing.has(legacy)) {
          db.exec(`UPDATE ${table} SET ${column} = ${legacy} WHERE ${legacy} IS NOT NULL`)
        }
      }
    }
    upgrade('ventas', [
      ['cliente_nombre', "TEXT DEFAULT ''", 'contacto'],
      ['nombre_empresa', "TEXT DEFAULT ''", 'cliente_empresa'],
      ['vendedor', "TEXT DEFAULT ''"],
      ['subtotal', 'REAL NOT NULL DEFAULT 0', 'monto'],
      ['iva', 'REAL NOT NULL DEFAULT 0'],
      ['total', 'REAL NOT NULL DEFAULT 0', 'monto'],
      ['estado_despacho', "TEXT DEFAULT 'Pendiente'"],
      ['metodo_despacho', "TEXT DEFAULT ''", 'despacho'],
      ['metodo_pago', "TEXT DEFAULT ''"],
      ['observaciones', "TEXT DEFAULT ''", 'detalle'],
      ['updated_at', 'TEXT', 'created_at']
    ])
    upgrade('venta_items', [
      ['catalogo_ref', 'TEXT'],
      ['ubicacion_personalizacion', "TEXT DEFAULT 'Corazón'", 'aplicacion'],
      ['precio_logos_extra', 'REAL NOT NULL DEFAULT 0', 'precio_logos_extra_total'],
      ['precio_unitario_final', 'REAL NOT NULL DEFAULT 0', 'precio_unitario_con_iva']
    ])
  })()

  addColumnIfMissing(
    'productos',
    'material',
    'TEXT'
  )

  addColumnIfMissing(
    'productos',
    'color',
    'TEXT'
  )

  addColumnIfMissing(
    'productos',
    'iva_porcentaje',
    'REAL NOT NULL DEFAULT 21'
  )

  addColumnIfMissing(
    'clientes',
    'cuit',
    'TEXT'
  )

  addColumnIfMissing(
    'clientes',
    'provincia',
    'TEXT'
  )

  addColumnIfMissing(
    'clientes',
    'activo',
    'INTEGER NOT NULL DEFAULT 1'
  )

  addColumnIfMissing(
    'movimientos',
    'categoria',
    'TEXT'
  )

  addColumnIfMissing(
    'movimientos',
    'metodo_pago',
    'TEXT'
  )

  addColumnIfMissing(
    'movimientos',
    'updated_at',
    'TEXT'
  )

  // ============================================================
  // DATOS INICIALES
  // ============================================================

  db.exec("CREATE TABLE IF NOT EXISTS app_migrations (id TEXT PRIMARY KEY, applied_at TEXT DEFAULT CURRENT_TIMESTAMP)")
  db.transaction(() => {
    if (!db.prepare("SELECT id FROM app_migrations WHERE id='initial-defaults-v1'").get()) {
      // Existing databases already received their defaults in earlier releases.
      if (!db.prepare("SELECT id FROM app_migrations WHERE id='shared-options-v1'").get()) insertInitialData()
      db.prepare("INSERT INTO app_migrations(id) VALUES ('initial-defaults-v1')").run()
    }
  })()
  require('./price-seed.cjs').seedPrices(db)
  require('./client-links.cjs').linkExistingSales(db)
  require('./shared-options.cjs').initializeOptions(db)
  require('./auth.cjs').initializeAuth(db)

  db.prepare(`
  INSERT OR IGNORE INTO empresa_config (
    id,
    nombre,
    cuit,
    direccion,
    telefono,
    logo
  )
  VALUES (1, ?, '', '', '', '')
`).run('Valentina Confecciones')

  console.log(
    'Base de datos inicializada correctamente.'
  )

  return db
}

// ============================================================
// AGREGAR COLUMNA SI NO EXISTE
// ============================================================

function addColumnIfMissing(
  table,
  column,
  definition
) {
  const columns =
    db
      .prepare(
        `PRAGMA table_info(${table})`
      )
      .all()

  const exists =
    columns.some(
      item =>
        item.name ===
        column
    )

  if (!exists) {
    db.exec(`
      ALTER TABLE ${table}
      ADD COLUMN ${column} ${definition}
    `)

    console.log(
      `Columna agregada: ${table}.${column}`
    )
  }
}

// ============================================================
// DATOS PREDETERMINADOS
// ============================================================

function insertInitialData() {
  db.prepare(`
    INSERT OR IGNORE INTO porcentajes_iva (
      nombre,
      valor
    )
    VALUES (?, ?)
  `).run(
    'IVA 21%',
    21
  )

  const insertEstadoVenta =
    db.prepare(`
      INSERT OR IGNORE INTO estados_venta (
        nombre
      )
      VALUES (?)
    `)

  for (const estado of [
    'Pendiente',
    'Parcial',
    'Pagada',
    'Cancelada'
  ]) {
    insertEstadoVenta.run(
      estado
    )
  }

  const categories = [
    'Gorras',
    'Pantalones',
    'Remeras',
    'Chombas',
    'Chalecos',
    'Camperas',
    'Buzos',
    'Coqueros',
    'Servicio Bordado',
    'Servicio DTF',
    'Metro de DTF'
  ]

  const materials = [
    'Algodón',
    'Piqué',
    'Gabardina',
    'Polar',
    'Matelasé',
    'Trucker',
    'Otro'
  ]

  const paymentMethods = [
    'Efectivo',
    'Banco Galicia',
    'Mercado Pago',
    'Banco Macro',
    'Banco Nación'
  ]

  const shippingMethods = [
    'BusPack',
    'Correo Argentino',
    'Vía Cargo',
    'Andreani',
    'Puerta a Puerta'
  ]

  const saleTypes = [
    'Minorista',
    'Mayorista',
    'Empresa',
    'Online'
  ]

  const insertCategory =
    db.prepare(`
      INSERT OR IGNORE
      INTO categorias (
        nombre,
        activo
      )
      VALUES (?, 1)
    `)

  const insertMaterial =
    db.prepare(`
      INSERT OR IGNORE
      INTO materiales (
        nombre,
        activo
      )
      VALUES (?, 1)
    `)

  const insertPayment =
    db.prepare(`
      INSERT OR IGNORE
      INTO metodos_pago (
        nombre,
        activo
      )
      VALUES (?, 1)
    `)

  const insertShipping =
    db.prepare(`
      INSERT OR IGNORE
      INTO metodos_despacho (
        nombre,
        activo
      )
      VALUES (?, 1)
    `)

  const insertSaleType =
    db.prepare(`
      INSERT OR IGNORE
      INTO tipos_venta (
        nombre,
        activo
      )
      VALUES (?, 1)
    `)

  categories.forEach(
    item =>
      insertCategory.run(item)
  )

  materials.forEach(
    item =>
      insertMaterial.run(item)
  )

  const optionsInitialized = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='app_migrations'").get() && db.prepare("SELECT id FROM app_migrations WHERE id='shared-options-v1'").get()
  if (!optionsInitialized) paymentMethods.forEach(
    item =>
      insertPayment.run(item)
  )

  shippingMethods.forEach(
    item =>
      insertShipping.run(item)
  )

  saleTypes.forEach(
    item =>
      insertSaleType.run(item)
  )

  // ==========================================================
  // PERSONALIZACIONES
  // ==========================================================

  const insertPersonalizationType =
    db.prepare(`
      INSERT OR IGNORE
      INTO tipos_personalizacion (
        nombre,
        activo
      )
      VALUES (?, 1)
    `)

  insertPersonalizationType.run(
    'BORDADO'
  )

  insertPersonalizationType.run(
    'DTF'
  )

  const bordado =
    db
      .prepare(`
        SELECT id
        FROM tipos_personalizacion
        WHERE nombre = 'BORDADO'
      `)
      .get()

  const dtf =
    db
      .prepare(`
        SELECT id
        FROM tipos_personalizacion
        WHERE nombre = 'DTF'
      `)
      .get()

  const insertOption =
    db.prepare(`
      INSERT INTO opciones_personalizacion (
        tipo_id,
        nombre,
        precio_minorista,
        precio_mayorista,
        activo
      )

      SELECT ?, ?, ?, ?, 1

      WHERE NOT EXISTS (
        SELECT 1
        FROM opciones_personalizacion
        WHERE tipo_id = ?
        AND nombre = ?
      )
    `)

  if (bordado) {
    insertOption.run(
      bordado.id,
      'Corazón',
      2000,
      2000,
      bordado.id,
      'Corazón'
    )

    insertOption.run(
      bordado.id,
      'Corazón + espalda',
      4000,
      4000,
      bordado.id,
      'Corazón + espalda'
    )

    insertOption.run(
      bordado.id,
      'Corazón + espalda + manga',
      5500,
      5500,
      bordado.id,
      'Corazón + espalda + manga'
    )

    db.prepare(`
      INSERT OR IGNORE
      INTO precios_logo_extra (
        tipo_id,
        precio_minorista,
        precio_mayorista,
        activo
      )
      VALUES (?, 1000, 1000, 1)
    `).run(
      bordado.id
    )
  }

  if (dtf) {
    insertOption.run(
      dtf.id,
      'Corazón',
      1500,
      1500,
      dtf.id,
      'Corazón'
    )

    insertOption.run(
      dtf.id,
      'Corazón + espalda',
      3500,
      3500,
      dtf.id,
      'Corazón + espalda'
    )

    insertOption.run(
      dtf.id,
      'Corazón + espalda + manga',
      4800,
      4800,
      dtf.id,
      'Corazón + espalda + manga'
    )

    db.prepare(`
      INSERT OR IGNORE
      INTO precios_logo_extra (
        tipo_id,
        precio_minorista,
        precio_mayorista,
        activo
      )
      VALUES (?, 800, 800, 1)
    `).run(
      dtf.id
    )
  }
}

// ============================================================
// OBTENER DB
// ============================================================

function getDatabase() {
  if (!db) {
    throw new Error(
      'La base de datos todavía no fue inicializada.'
    )
  }

  return db
}

// ============================================================
// CERRAR DB
// ============================================================

function closeDatabase() {
  if (db) {
    db.close()
    db = null
  }
}

module.exports = {
  initDatabase,
  getDatabase,
  closeDatabase,
  getDatabasePath
}
