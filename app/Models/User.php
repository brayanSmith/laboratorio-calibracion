<?php

namespace App\Models;

use App\Enums\RecorridoLaboratorio;
use App\Modules\Catalogos\Models\Bahia;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Appends;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Laravel\Fortify\Contracts\PasskeyUser;
use Laravel\Fortify\PasskeyAuthenticatable;
use Laravel\Fortify\TwoFactorAuthenticatable;
use Spatie\Permission\Traits\HasRoles;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $firma Ruta de la imagen de la firma, para los PDF de mantenimiento y calibración
 * @property string|null $foto Ruta de la foto de perfil
 * @property-read string|null $avatar URL pública de la foto de perfil
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property int|null $tenant_id
 * @property bool $is_platform_admin
 * @property bool $must_change_password
 * @property list<string>|null $recorridos_vistos los recorridos guiados del laboratorio que ya vio
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Tenant|null $tenant
 * @property-read Collection<int, Bahia> $bahias
 */
#[Fillable(['name', 'email', 'password'])]
#[Appends(['avatar'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token', 'recorridos_vistos'])]
class User extends Authenticatable implements PasskeyUser
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasRoles, Notifiable, PasskeyAuthenticatable, TwoFactorAuthenticatable;

    /**
     * Si el usuario usa el panel de Plataforma: es administrador de plataforma y la app es
     * multi tenant. Con un solo laboratorio (MULTI_TENANT=false) no hay panel de Plataforma.
     */
    public function usaPanelPlataforma(): bool
    {
        return $this->is_platform_admin && config('app.multi_tenant');
    }

    /**
     * Los recorridos guiados del laboratorio que el usuario ya vio. Se descartan los que ya
     * no existen (p. ej. uno que cambió de versión).
     *
     * @return list<string>
     */
    public function recorridosVistos(): array
    {
        return array_values(array_filter(
            $this->recorridos_vistos ?? [],
            fn (mixed $clave): bool => is_string($clave) && RecorridoLaboratorio::tryFrom($clave) !== null,
        ));
    }

    /**
     * Anota que el usuario vio el recorrido, sin tocar su fecha de actualización (no es un
     * cambio de sus datos).
     */
    public function marcarRecorridoVisto(RecorridoLaboratorio $recorrido): void
    {
        $vistos = $this->recorridosVistos();

        if (in_array($recorrido->value, $vistos, true)) {
            return;
        }

        $this->recorridos_vistos = [...$vistos, $recorrido->value];

        static::withoutTimestamps(fn () => $this->save());
    }

    /**
     * Get the public URL path of the user's signature, if they registered one.
     */
    public function firmaUrl(): ?string
    {
        return $this->publicUrl($this->firma);
    }

    /**
     * Get the public URL path of the user's profile photo, if they uploaded one.
     *
     * @return Attribute<string|null, never>
     */
    protected function avatar(): Attribute
    {
        return Attribute::get(fn (): ?string => $this->publicUrl($this->foto));
    }

    /**
     * Resolve a path of the public disk to a URL independent of the host serving the app.
     */
    private function publicUrl(?string $file): ?string
    {
        if (! $file) {
            return null;
        }

        $url = Storage::disk('public')->url($file);

        if (config('filesystems.disks.public.driver') !== 'local') {
            return $url;
        }

        $path = parse_url($url, PHP_URL_PATH);

        return is_string($path) ? $path : $url;
    }

    /**
     * Get the tenant this user belongs to.
     *
     * @return BelongsTo<Tenant, $this>
     */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    /**
     * Get the bahías assigned to this user.
     *
     * @return BelongsToMany<Bahia, $this>
     */
    public function bahias(): BelongsToMany
    {
        return $this->belongsToMany(Bahia::class)->withTimestamps();
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
            'is_platform_admin' => 'boolean',
            'must_change_password' => 'boolean',
            'recorridos_vistos' => 'array',
        ];
    }
}
