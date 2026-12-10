package com.example.healthyfood.ui.recipes

import android.os.Bundle
import androidx.fragment.app.Fragment
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.TextView
import androidx.core.content.ContextCompat
import androidx.fragment.app.setFragmentResult
import com.example.healthyfood.R
import com.bumptech.glide.Glide

class RecipeDetailFragment : Fragment() {

    private lateinit var recipe: Recipe

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        recipe = arguments?.getSerializable("recipe") as Recipe
    }

    override fun onCreateView(
        inflater: LayoutInflater, container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        return inflater.inflate(R.layout.fragment_recipe_detail, container, false)
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)

        val imageView = view.findViewById<ImageView>(R.id.ivDetailImage)

        if (!recipe.imageUrl.isNullOrEmpty()) {
            Glide.with(this)
                .load(recipe.imageUrl)
                .placeholder(R.drawable.ic_placeholder)  // или R.drawable.ovsanka как заглушку
                .error(R.drawable.ic_placeholder)
                .into(imageView)
        } else {
            imageView.setImageResource(recipe.imageRes)
        }
        view.findViewById<TextView>(R.id.tvDetailTitle).text = recipe.title
        view.findViewById<TextView>(R.id.tvDetailDesc).text = recipe.description
        view.findViewById<TextView>(R.id.tvIngredientsList).text =
            recipe.ingredients.joinToString("\n")
        view.findViewById<TextView>(R.id.tvStepsList).text =
            recipe.steps.joinToString("\n")

        view.findViewById<TextView>(R.id.tvCaloriesValue).text = "${recipe.calories} ккал"
        view.findViewById<TextView>(R.id.tvProteinsValue).text = "${recipe.proteins} г белков"
        view.findViewById<TextView>(R.id.tvFatsValue).text = "${recipe.fats} г жиров"
        view.findViewById<TextView>(R.id.tvCarbsValue).text = "${recipe.carbs} г углеводов"

        val btnFav = view.findViewById<ImageButton>(R.id.btnFavoriteDetail)
        updateFavoriteIcon(btnFav, recipe.isFavorite)

        btnFav.setOnClickListener {
            recipe.isFavorite = !recipe.isFavorite
            updateFavoriteIcon(btnFav, recipe.isFavorite)
            saveFavoriteState(recipe.id, recipe.isFavorite)

            setFragmentResult(
                "favorite_update",
                Bundle().apply {
                    putInt("recipeId", recipe.id)
                    putBoolean("isFavorite", recipe.isFavorite)
                }
            )
        }
    }

    private fun saveFavoriteState(id: Int, isFavorite: Boolean) {
        val prefs = requireContext().getSharedPreferences("favorites", android.content.Context.MODE_PRIVATE)
        prefs.edit().putBoolean("fav_$id", isFavorite).apply()
    }

    private fun updateFavoriteIcon(button: ImageButton, isFavorite: Boolean) {
        if (isFavorite) {
            button.setImageResource(R.drawable.star)
            button.setColorFilter(
                ContextCompat.getColor(requireContext(), R.color.orange)
            )
        } else {
            button.setImageResource(R.drawable.star_border)
            button.setColorFilter(
                ContextCompat.getColor(requireContext(), android.R.color.darker_gray)
            )
        }
    }
}