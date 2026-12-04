<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Repositories\Contracts\ProductRepositoryInterface;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    public function __construct(
        private ProductRepositoryInterface $productRepository,
    ) {}

    public function index(Request $request)
    {
        $query = \App\Models\Product::with(['coverImage', 'images', 'seller:id,name', 'category']);

        $status = $request->input('status');

        if ($status === 'deleted') {
            $query->onlyTrashed()->with(['seller' => fn ($q) => $q->withTrashed()->select('id', 'name')]);
        } elseif ($status) {
            $query->where('status', $status);
        }

        if ($search = $request->input('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        $products = $query->latest()->paginate($request->integer('per_page', 15));

        return $this->success(ProductResource::collection($products)->response()->getData(true));
    }

    public function approve(int $id)
    {
        $product = $this->productRepository->findOrFail($id);
        $product->update([
            'status' => ProductStatus::APPROVED,
            'rejection_reason' => null,
        ]);
        return $this->success(message: 'Ürün onaylandı.');
    }

    public function reject(Request $request, int $id)
    {
        $request->validate(['reason' => ['required', 'string', 'max:500']]);
        $product = $this->productRepository->findOrFail($id);
        $product->update([
            'status' => ProductStatus::REJECTED,
            'rejection_reason' => $request->reason,
        ]);
        return $this->success(message: 'Ürün reddedildi.');
    }

    /**
     * Why: super admins must be able to remove any product, including approved ones.
     * What: soft deletes the product so existing order history stays intact.
     * Input: product id. Output: success JSON. Access is limited by the super_admin route middleware.
     */
    public function destroy(int $id)
    {
        $this->productRepository->findOrFail($id)->delete();
        return $this->success(message: 'Ürün silindi.');
    }
}
