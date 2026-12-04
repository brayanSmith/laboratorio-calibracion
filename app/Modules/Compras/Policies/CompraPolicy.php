<?php

namespace App\Modules\Compras\Policies;

use App\Enums\TenantPermission;
use App\Models\User;
use App\Modules\Compras\Models\Compra;

class CompraPolicy
{
    /**
     * Determine whether the user can view any models.
     */
    public function viewAny(User $user): bool
    {
        return $user->can(TenantPermission::ComprasVer->value);
    }

    /**
     * Determine whether the user can create models.
     */
    public function create(User $user): bool
    {
        return $user->can(TenantPermission::ComprasCrear->value);
    }

    /**
     * Determine whether the user can update the model.
     */
    public function update(User $user, Compra $compra): bool
    {
        return $user->tenant_id === $compra->tenant_id
            && $user->can(TenantPermission::ComprasEditar->value);
    }

    /**
     * Determine whether the user can delete the model.
     */
    public function delete(User $user, Compra $compra): bool
    {
        return $user->tenant_id === $compra->tenant_id
            && $user->can(TenantPermission::ComprasEliminar->value);
    }
}
