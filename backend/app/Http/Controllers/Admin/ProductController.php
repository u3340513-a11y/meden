<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Repositories\Contracts\ProductRepositoryInterface;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    public function __construct(
        private ProductRepositoryInterface $productRepository,
    ) {}

    public function index(Request $request)
    {
        $query = Product::with(['coverImage', 'images', 'seller:id,name', 'category']);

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
     * Why: admins fix a removed listing (e.g. a wrong price) before putting it back on sale.
     * Input: soft-deleted product id and the editable fields. Output: success JSON; stays deleted.
     */
    public function update(Request $request, int $id)
    {
        $product = Product::onlyTrashed()->findOrFail($id);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:200'],
            'description' => ['required', 'string'],
            'price' => ['required', 'numeric', 'min:1', 'max:99999999'],
            'discounted_price' => ['nullable', 'numeric', 'min:1', 'lt:price'],
            'stock' => ['required', 'integer', 'min:0'],
        ], [
            'discounted_price.lt' => 'İndirimli fiyat, normal fiyattan düşük olmalıdır.',
        ]);
        $product->update($data);
        return $this->success(message: 'Ürün güncellendi.');
    }

    /**
     * Why: puts a removed product back on sale; a closed seller account must not get listings back.
     * Input: soft-deleted product id. Output: success JSON, or 422 when the seller was deleted.
     */
    public function restore(int $id)
    {
        $product = Product::onlyTrashed()->findOrFail($id);
        if (!$product->seller()->exists()) {
            return $this->error('Satıcı hesabı silinmiş, ürün yayına alınamaz.', 422);
        }
        $product->fill([
            'status' => ProductStatus::APPROVED,
            'rejection_reason' => null,
            'is_active' => true,
        ]);
        $product->restore();
        return $this->success(message: 'Ürün yeniden yayında.');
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
