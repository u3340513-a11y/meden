<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Repositories\Contracts\UserRepositoryInterface;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    public function __construct(
        private UserRepositoryInterface $userRepository,
    ) {}

    public function index(Request $request)
    {
        return $this->success(
            $this->userRepository->paginate(
                $request->integer('per_page', 15),
                $request->only('search', 'role')
            )
        );
    }

    public function show(int $id)
    {
        $user = $this->userRepository->findOrFail($id);
        $user->load(['city', 'referrer:id,name,email']);
        return $this->success(new UserResource($user));
    }

    public function update(Request $request, int $id)
    {
        $user = $this->userRepository->findOrFail($id);
        if ($user->id !== auth()->id() && !$this->canManage($user)) {
            return $this->error('Bu hesabı yalnızca süper admin düzenleyebilir.', 403);
        }
        if (is_string($request->phone)) {
            $request->merge(['phone' => preg_replace('/[\s\-().]/', '', $request->phone)]);
        }
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'email' => ['sometimes', 'required', 'email', 'max:191', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:20', Rule::unique('users', 'phone')->ignore($user->id)],
        ], [
            'email.unique' => 'Bu e-posta adresi zaten kullanılıyor.',
            'phone.unique' => 'Bu cep telefonu numarası zaten kullanılıyor.',
        ]);
        $this->userRepository->update($user, $data);
        return $this->success(message: 'Kullanıcı güncellendi.');
    }

    public function updateRole(Request $request, int $id)
    {
        $user = $this->userRepository->findOrFail($id);
        $request->validate([
            'role' => ['required', 'in:' . implode(',', array_column(UserRole::cases(), 'value'))],
        ]);
        $user->update(['role' => $request->role]);
        return $this->success(message: 'Kullanıcı rolü güncellendi.');
    }

    public function destroy(int $id)
    {
        $user = $this->userRepository->findOrFail($id);
        if ($user->isSuperAdmin()) {
            return $this->error('Süper admin silinemez.', 403);
        }
        if (!$this->canManage($user)) {
            return $this->error('Bu hesabı yalnızca süper admin silebilir.', 403);
        }
        // Soft delete keeps order history; tokens and listings must go so the account is really closed.
        DB::transaction(function () use ($user) {
            $user->tokens()->delete();
            $user->products()->delete();
            $user->delete();
        });
        return $this->success(message: 'Kullanıcı silindi.');
    }

    /**
     * Why: a plain admin must not be able to take over or remove another admin or a super admin.
     * Input: target account. Output: whether the signed-in admin may edit or delete it.
     */
    private function canManage(User $target): bool
    {
        return auth()->user()->isSuperAdmin() || $target->role === UserRole::USER;
    }
}
