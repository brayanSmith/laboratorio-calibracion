import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    Building2,
    CalendarDays,
    ChevronDown,
    ClipboardCheck,
    Gauge,
    LogOut,
    ShieldCheck,
    UsersRound,
    Wrench,
} from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import BrandingHead from '@/components/branding-head';
import ElegirSeguimiento from '@/components/seguimiento/elegir-seguimiento';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { dashboard, login, logout } from '@/routes';
import { login as portalLogin } from '@/routes/portal';

const features = [
    {
        icon: Gauge,
        title: 'Calibraciones',
        description:
            'Registra y da seguimiento a cada calibración con sus alcances de medición y resultados.',
    },
    {
        icon: ClipboardCheck,
        title: 'Control de equipos',
        description:
            'Gestiona ingresos, despachos y el historial completo de cada equipo de tus clientes.',
    },
    {
        icon: CalendarDays,
        title: 'Agenda',
        description:
            'Planifica actividades y mantén al equipo coordinado con una agenda centralizada.',
    },
    {
        icon: Wrench,
        title: 'Mantenimientos',
        description:
            'Programa y documenta los mantenimientos para conservar la trazabilidad.',
    },
];

/**
 * "Iniciar sesión" despliega las dos puertas: la del personal del laboratorio y la del
 * portal de clientes (que también deja crear la cuenta).
 */
function MenuIniciarSesion({
    variant = 'default',
    size = 'default',
}: {
    variant?: 'default' | 'outline';
    size?: 'default' | 'lg';
}) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant={variant}
                    size={size}
                    data-test="welcome-iniciar-sesion"
                >
                    Iniciar sesión
                    <ChevronDown />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="w-64">
                <DropdownMenuItem asChild>
                    <Link href={login()} className="flex items-start gap-3">
                        <Building2 className="mt-0.5 size-4" />
                        <span>
                            <span className="block font-medium">
                                Personal del laboratorio
                            </span>
                            <span className="block text-xs text-muted-foreground">
                                Panel de gestión
                            </span>
                        </span>
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <Link
                        href={portalLogin()}
                        className="flex items-start gap-3"
                        data-test="welcome-portal"
                    >
                        <UsersRound className="mt-0.5 size-4" />
                        <span>
                            <span className="block font-medium">
                                Portal de clientes
                            </span>
                            <span className="block text-xs text-muted-foreground">
                                Tus equipos, certificados e informes
                            </span>
                        </span>
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

/** Para quien ya entró al panel: salir sin tener que ir hasta su menú de usuario. */
function BotonCerrarSesion({ size = 'default' }: { size?: 'default' | 'lg' }) {
    return (
        <Button asChild variant="outline" size={size}>
            <Link
                href={logout()}
                as="button"
                onClick={() => router.flushAll()}
                data-test="welcome-cerrar-sesion"
            >
                <LogOut />
                Cerrar sesión
            </Link>
        </Button>
    );
}

export default function Welcome() {
    const { auth, plataforma } = usePage().props;
    const nombre = plataforma.nombre;

    return (
        <>
            <Head title="Bienvenido" />
            <BrandingHead />
            <div className="relative flex min-h-screen flex-col overflow-hidden bg-background text-foreground">
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_0%,color-mix(in_oklab,var(--primary)_14%,transparent),transparent)]"
                />
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)] bg-[size:48px_48px] opacity-40"
                />

                <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
                    <div className="flex items-center gap-2">
                        {plataforma.logo_url ? (
                            <img
                                src={plataforma.logo_url}
                                alt={`Logo de ${nombre}`}
                                className="size-8 rounded-md bg-white object-contain"
                                data-test="welcome-logo"
                            />
                        ) : (
                            <div className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                                <AppLogoIcon className="size-5 fill-current" />
                            </div>
                        )}
                        <span className="font-semibold">{nombre}</span>
                    </div>
                    <nav className="flex items-center gap-2">
                        {auth.user ? (
                            <>
                                <Button asChild>
                                    <Link href={dashboard()}>Ir al panel</Link>
                                </Button>
                                <BotonCerrarSesion />
                            </>
                        ) : (
                            <MenuIniciarSesion variant="outline" />
                        )}
                    </nav>
                </header>

                <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-12 lg:py-20">
                    <section className="mx-auto flex max-w-3xl flex-col items-center text-center opacity-100 transition-all duration-700 starting:translate-y-4 starting:opacity-0">
                        <span className="mb-6 inline-flex items-center gap-2 rounded-full border bg-background/70 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
                            <ShieldCheck className="size-3.5" />
                            Trazabilidad y control de calidad
                        </span>
                        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
                            Gestión de calibraciones
                            <span className="block bg-gradient-to-r from-primary to-muted-foreground bg-clip-text text-transparent">
                                simple, precisa y trazable
                            </span>
                        </h1>
                        <p className="mt-6 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">
                            Administra los equipos, calibraciones, ingresos y
                            mantenimientos de {nombre} desde un solo lugar.
                        </p>
                        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                            {auth.user ? (
                                <>
                                    <Button asChild size="lg">
                                        <Link href={dashboard()}>
                                            Ir al panel
                                            <ArrowRight />
                                        </Link>
                                    </Button>
                                    <BotonCerrarSesion size="lg" />
                                </>
                            ) : (
                                <MenuIniciarSesion size="lg" />
                            )}
                            {/* Para los clientes: consultan sus equipos sin cuenta, por el
                                código de un ingreso o por todas sus bahías. */}
                            <ElegirSeguimiento />
                        </div>
                    </section>

                    <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:mt-24 lg:grid-cols-4">
                        {features.map(({ icon: Icon, title, description }) => (
                            <div
                                key={title}
                                className="group rounded-xl border bg-card/80 p-5 shadow-xs backdrop-blur transition hover:-translate-y-0.5 hover:shadow-md"
                            >
                                <div className="mb-4 flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                                    <Icon className="size-5" />
                                </div>
                                <h2 className="mb-1.5 font-medium">{title}</h2>
                                <p className="text-sm text-muted-foreground">
                                    {description}
                                </p>
                            </div>
                        ))}
                    </section>
                </main>

                <footer className="relative z-10 py-6 text-center text-xs text-muted-foreground">
                    © {new Date().getFullYear()} {nombre}. Todos los derechos
                    reservados.
                </footer>
            </div>
        </>
    );
}
