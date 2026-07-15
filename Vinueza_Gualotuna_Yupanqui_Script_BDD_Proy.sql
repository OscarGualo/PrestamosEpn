CREATE DATABASE GestionPrestamosEPN;
GO

USE GestionPrestamosEPN;
GO
-- tabla sede 
CREATE TABLE Sede (
    id_sede CHAR(2) NOT NULL,
    nombre_sede VARCHAR(100) NOT NULL,
    ciudad VARCHAR(100) NOT NULL,
    direccion VARCHAR(150) NOT NULL,

    CONSTRAINT PK_Sede PRIMARY KEY (id_sede)
);
GO

-- tabla laptop
CREATE TABLE Laptop (
    id_laptop INT IDENTITY(1,1) NOT NULL,
    marca VARCHAR(50) NOT NULL,
    modelo VARCHAR(50) NOT NULL,
    memoria_ram VARCHAR(20) NOT NULL,
    procesador VARCHAR(100) NOT NULL,
    disponibilidad VARCHAR(20) NOT NULL,
    estado_fisico VARCHAR(20) NOT NULL,
    id_sede_laptop CHAR(2) NOT NULL,

    CONSTRAINT PK_Laptop PRIMARY KEY (id_laptop),

    CONSTRAINT FK_Laptop_Sede 
        FOREIGN KEY (id_sede_laptop) 
        REFERENCES Sede(id_sede),

    CONSTRAINT CK_Laptop_Disponibilidad 
        CHECK (disponibilidad IN ('Disponible', 'Ocupado')),

    CONSTRAINT CK_Laptop_EstadoFisico 
        CHECK (estado_fisico IN ('Bueno', 'Regular', 'Malo'))
);
GO


-- tabla encargado
CREATE TABLE Encargado (
    cedula_encargado VARCHAR(10) NOT NULL,
    nombre_encargado VARCHAR(50) NOT NULL,
    apellido_encargado VARCHAR(50) NOT NULL,
    telefono_encargado VARCHAR(15) NOT NULL,
    correo_encargado VARCHAR(100) NOT NULL,
    nivel_titulo_encargado VARCHAR(50) NOT NULL,
    salario DECIMAL(10,2) NOT NULL,
    id_sede_encargado CHAR(2) NOT NULL,

    CONSTRAINT PK_Encargado PRIMARY KEY (cedula_encargado),

    CONSTRAINT FK_Encargado_Sede 
        FOREIGN KEY (id_sede_encargado) 
        REFERENCES Sede(id_sede),

    CONSTRAINT CK_Encargado_NivelTitulo 
        CHECK (nivel_titulo_encargado IN ('Tercer nivel', 'Cuarto nivel', 'Quinto nivel')),

    CONSTRAINT CK_Encargado_Salario 
        CHECK (salario > 482)
);
GO


-- tabla ayudante
CREATE TABLE Ayudante (
    cedula_ayudante VARCHAR(10) NOT NULL,
    nombre_ayudante VARCHAR(50) NOT NULL,
    apellido_ayudante VARCHAR(50) NOT NULL,
    telefono_ayudante VARCHAR(15) NOT NULL,
    correo_ayudante VARCHAR(100) NOT NULL,
    nivel_titulo_ayudante VARCHAR(50) NOT NULL,
    costo_hora DECIMAL(10,2) NOT NULL,
    cedula_encargado VARCHAR(10) NOT NULL,

    CONSTRAINT PK_Ayudante PRIMARY KEY (cedula_ayudante),

    CONSTRAINT FK_Ayudante_Encargado
        FOREIGN KEY (cedula_encargado)
        REFERENCES Encargado(cedula_encargado),

    CONSTRAINT CK_Ayudante_NivelTitulo
        CHECK (nivel_titulo_ayudante IN ('Tercer nivel', 'Cuarto nivel', 'Quinto nivel')),

    CONSTRAINT CK_Ayudante_CostoHora
        CHECK (costo_hora > 0),

    CONSTRAINT CK_Ayudante_NoMismoEncargado
        CHECK (cedula_ayudante <> cedula_encargado)
        
);
GO


-- tabla estudiante
CREATE TABLE Estudiante (
    codigo_unico VARCHAR(20) NOT NULL,
    cedula_estudiante VARCHAR(10) NOT NULL,
    nombre_estudiante VARCHAR(50) NOT NULL,
    apellido_estudiante VARCHAR(50) NOT NULL,
    correo_institucional VARCHAR(100) NOT NULL,
    carrera VARCHAR(100) NOT NULL,

    CONSTRAINT PK_Estudiante PRIMARY KEY (codigo_unico),

    CONSTRAINT AK_Estudiante_Cedula 
        UNIQUE (cedula_estudiante)
);
GO


-- tabla prestamo
CREATE TABLE Prestamo (
    id_laptop_prestamo INT NOT NULL,
    nro_prestamo INT NOT NULL,
    fecha_prestamo DATE NOT NULL,
    fecha_devolucion DATE NULL,
    estado_prestamo VARCHAR(20) NOT NULL,
    codigo_unico_estudiante VARCHAR(20) NOT NULL,
    cedula_encargado_prestamo VARCHAR(10) NOT NULL,

    CONSTRAINT PK_Prestamo 
        PRIMARY KEY (id_laptop_prestamo, nro_prestamo),

    CONSTRAINT FK_Prestamo_Laptop 
        FOREIGN KEY (id_laptop_prestamo) 
        REFERENCES Laptop(id_laptop),

    CONSTRAINT FK_Prestamo_Estudiante 
        FOREIGN KEY (codigo_unico_estudiante) 
        REFERENCES Estudiante(codigo_unico),

    CONSTRAINT FK_Prestamo_Encargado 
        FOREIGN KEY (cedula_encargado_prestamo) 
        REFERENCES Encargado(cedula_encargado),

    CONSTRAINT CK_Prestamo_Estado 
        CHECK (estado_prestamo IN ('Activo', 'Inactivo')),

    CONSTRAINT CK_Prestamo_Fechas 
        CHECK (fecha_devolucion IS NULL OR fecha_devolucion >= fecha_prestamo)
);
GO




-- registros sede
INSERT INTO Sede (id_sede, nombre_sede, ciudad, direccion)
VALUES
('01', 'Rubén Orellana', 'Quito', 'Av. Ladrón de Guevara E11-253'),
('02', 'El Bosque', 'Quito', 'Sector El Bosque, Calle 1');
GO


-- registros laptop
-- id_laptop es IDENTITY, por eso NO se inserta manualmente
INSERT INTO Laptop (
    marca, modelo, memoria_ram, procesador,
    disponibilidad, estado_fisico, id_sede_laptop
)
VALUES
('Lenovo', 'ThinkPad E14', '16GB', 'Intel Core i7-8va gen', 'Ocupado', 'Bueno', '01'),
('HP', 'ProBook 440', '8GB', 'Intel Core i5-10ma gen', 'Disponible', 'Bueno', '01'),
('Dell', 'Latitude 5420', '16GB', 'Intel Core i7-11va gen', 'Ocupado', 'Regular', '01'),
('Asus', 'VivoBook 15', '8GB', 'Intel Core i5-11va gen', 'Disponible', 'Bueno', '01'),
('Acer', 'Aspire 5', '12GB', 'Intel Core i5-12va gen', 'Disponible', 'Regular', '01'),
('Lenovo', 'IdeaPad 5', '16GB', 'AMD Ryzen 7 5700U', 'Ocupado', 'Bueno', '02'),
('HP', 'EliteBook 840', '16GB', 'Intel Core i7-12va gen', 'Disponible', 'Bueno', '02'),
('Dell', 'Inspiron 14', '8GB', 'Intel Core i5-12va gen', 'Disponible', 'Malo', '02'),
('Asus', 'ZenBook 14', '16GB', 'Intel Core Ultra 7', 'Ocupado', 'Bueno', '02'),
('Acer', 'Swift 3', '8GB', 'AMD Ryzen 5 5500U', 'Disponible', 'Regular', '02');
GO


-- registros encargado
INSERT INTO Encargado (
    cedula_encargado, nombre_encargado, apellido_encargado,
    telefono_encargado, correo_encargado, nivel_titulo_encargado,
    salario, id_sede_encargado
)
VALUES
('1712345678', 'Carlos', 'Paredes', '0991234567', 'carlos.paredes@epn.edu.ec', 'Tercer nivel', 850.00, '01'),
('1723456789', 'Andrea', 'Molina', '0992345678', 'andrea.molina@epn.edu.ec', 'Cuarto nivel', 1200.00, '01'),
('1734567890', 'Luis', 'Salazar', '0993456789', 'luis.salazar@epn.edu.ec', 'Tercer nivel', 900.00, '01'),
('1745678901', 'Gabriela', 'Torres', '0994567890', 'gabriela.torres@epn.edu.ec', 'Quinto nivel', 1600.00, '01'),
('1756789012', 'Mateo', 'Herrera', '0995678901', 'mateo.herrera@epn.edu.ec', 'Tercer nivel', 780.00, '01'),
('1767890123', 'Daniela', 'Vargas', '0981234567', 'daniela.vargas@epn.edu.ec', 'Cuarto nivel', 1150.00, '02'),
('1778901234', 'Fernando', 'Castro', '0982345678', 'fernando.castro@epn.edu.ec', 'Tercer nivel', 820.00, '02'),
('1789012345', 'Paola', 'Reyes', '0983456789', 'paola.reyes@epn.edu.ec', 'Cuarto nivel', 1250.00, '02'),
('1790123456', 'Santiago', 'Cevallos', '0984567890', 'santiago.cevallos@epn.edu.ec', 'Tercer nivel', 880.00, '02'),
('1701234567', 'Camila', 'Muñoz', '0985678901', 'camila.munoz@epn.edu.ec', 'Quinto nivel', 1700.00, '02');
GO


-- registros ayudante
-- según el enunciado, los ayudantes pertenecen a encargados de la sede Rubén Orellana
INSERT INTO Ayudante (
    cedula_ayudante, nombre_ayudante, apellido_ayudante,
    telefono_ayudante, correo_ayudante, nivel_titulo_ayudante,
    costo_hora, cedula_encargado
)
VALUES
('1801234567', 'Javier', 'López', '0971111111', 'javier.lopez@epn.edu.ec', 'Tercer nivel', 5.50, '1712345678'),
('1802345678', 'Valeria', 'Núñez', '0972222222', 'valeria.nunez@epn.edu.ec', 'Tercer nivel', 5.25, '1723456789'),
('1803456789', 'Ricardo', 'Mejía', '0973333333', 'ricardo.mejia@epn.edu.ec', 'Cuarto nivel', 6.00, '1734567890'),
('1804567890', 'Nicole', 'Suárez', '0974444444', 'nicole.suarez@epn.edu.ec', 'Tercer nivel', 5.75, '1745678901');
GO


-- registros estudiante
INSERT INTO Estudiante (
    codigo_unico, cedula_estudiante, nombre_estudiante,
    apellido_estudiante, correo_institucional, carrera
)
VALUES
('2026001', '1851111111', 'Sebastián', 'Ramírez', 'sebastian.ramirez@epn.edu.ec', 'Ingeniería Ambiental'),
('2026002', '1852222222', 'María', 'Gómez', 'maria.gomez@epn.edu.ec', 'Ingeniería Civil'),
('2026003', '1853333333', 'Juan', 'Cárdenas', 'juan.cardenas@epn.edu.ec', 'Ingeniería Eléctrica'),
('2026004', '1854444444', 'Emily', 'Flores', 'emily.flores@epn.edu.ec', 'Ingeniería Mecánica'),
('2026005', '1855555555', 'Diego', 'Acosta', 'diego.acosta@epn.edu.ec', 'Ingeniería Química'),
('2026006', '1856666666', 'Ana', 'Morales', 'ana.morales@epn.edu.ec', 'Ingeniería en Petróleos'),
('2026007', '1857777777', 'Kevin', 'Ponce', 'kevin.ponce@epn.edu.ec', 'Ingeniería de Software'),
('2026008', '1858888888', 'Lucía', 'Benítez', 'lucia.benitez@epn.edu.ec', 'Ingeniería en Tecnologías de la Información'),
('2026009', '1859999999', 'Tomás', 'Vera', 'tomas.vera@epn.edu.ec', 'Ingeniería Agroindustrial'),
('2026010', '1861111111', 'Isabella', 'Ortega', 'isabella.ortega@epn.edu.ec', 'Tecnología Superior en Desarrollo de Software'),
('2026011', '1862222222', 'Nicolás', 'Rivas', 'nicolas.rivas@epn.edu.ec', 'Tecnología Superior en Redes y Telecomunicaciones');
GO


-- registros prestamo
-- id_laptop_prestamo depende de que las laptops se hayan insertado desde 1 hasta 10
-- préstamos activos: fecha_devolucion NULL
-- préstamos inactivos: tienen fecha_devolucion
INSERT INTO Prestamo (
    id_laptop_prestamo, nro_prestamo, fecha_prestamo,
    fecha_devolucion, estado_prestamo, codigo_unico_estudiante,
    cedula_encargado_prestamo
)
VALUES
(1, 1, '2026-01-10', NULL, 'Activo', '2026001', '1712345678'),
(2, 1, '2026-01-15', '2026-01-20', 'Inactivo', '2026002', '1723456789'),
(3, 1, '2026-02-03', NULL, 'Activo', '2026003', '1734567890'),
(4, 1, '2026-02-12', '2026-02-16', 'Inactivo', '2026004', '1745678901'),
(5, 1, '2026-03-01', '2026-03-05', 'Inactivo', '2026005', '1756789012'),
(6, 1, '2026-03-18', NULL, 'Activo', '2026006', '1767890123'),
(7, 1, '2026-04-07', '2026-04-10', 'Inactivo', '2026007', '1778901234'),
(8, 1, '2026-04-20', '2026-04-25', 'Inactivo', '2026008', '1789012345'),
(9, 1, '2026-05-02', NULL, 'Activo', '2026009', '1790123456'),
(10, 1, '2026-05-15', '2026-05-18', 'Inactivo', '2026010', '1701234567');
GO