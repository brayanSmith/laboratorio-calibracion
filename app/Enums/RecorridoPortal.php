<?php

namespace App\Enums;

/**
 * Los recorridos guiados del portal de clientes (ver resources/js/lib/recorridos-portal.ts).
 * Al cambiar mucho un recorrido conviene cambiarle el valor (p. ej. "equipos-v2") para que
 * los clientes que ya lo vieron lo vuelvan a ver.
 */
enum RecorridoPortal: string
{
    case Equipos = 'equipos';
    case Equipo = 'equipo';
    case TrazaEquipo = 'traza-equipo';
    case Cuenta = 'cuenta';
    case Seguimiento = 'seguimiento';
}
