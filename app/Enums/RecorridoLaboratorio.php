<?php

namespace App\Enums;

/**
 * Los recorridos guiados del panel del laboratorio (ver resources/js/lib/recorridos-laboratorio.ts).
 * Al cambiar mucho un recorrido conviene cambiarle el valor (p. ej. "equipos-v2") para que
 * los usuarios que ya lo vieron lo vuelvan a ver.
 */
enum RecorridoLaboratorio: string
{
    case Dashboard = 'dashboard';
    case Objetivos = 'objetivos';
    case Equipos = 'equipos';
    case Ingresos = 'ingresos';
    case Mantenimientos = 'mantenimientos';
    case Calibraciones = 'calibraciones';
    case Despachos = 'despachos';
    case Clientes = 'clientes';
    case Areas = 'areas';
    case Bahias = 'bahias';
    case Novedades = 'novedades';
    case Recordatorio = 'recordatorio';
    case Catalogo = 'catalogo';
    case Usuarios = 'usuarios';
    case Roles = 'roles';
}
