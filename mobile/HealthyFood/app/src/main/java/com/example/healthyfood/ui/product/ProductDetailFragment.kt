package com.example.healthyfood.ui.product

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.TextView
import androidx.fragment.app.Fragment
import com.bumptech.glide.Glide
import com.example.healthyfood.R

class ProductDetailFragment : Fragment() {

    override fun onCreateView(
        inflater: LayoutInflater, container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        return inflater.inflate(R.layout.fragment_product_detail, container, false)
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)

        val product = arguments?.getSerializable("product") as? Product ?: return

        view.findViewById<TextView>(R.id.tvProductDetailTitle).text = product.title
        view.findViewById<TextView>(R.id.tvProductDetailDesc).text =
            product.fullDescription.ifEmpty { product.description }

        val imageView = view.findViewById<ImageView>(R.id.ivProductDetailImage)
        if (!product.imageUrl.isNullOrEmpty()) {
            Glide.with(this)
                .load(product.imageUrl)
                .placeholder(android.R.drawable.ic_menu_gallery)
                .error(android.R.drawable.ic_menu_gallery)
                .into(imageView)
        } else {
            imageView.setImageResource(product.imageRes)
        }
    }
}