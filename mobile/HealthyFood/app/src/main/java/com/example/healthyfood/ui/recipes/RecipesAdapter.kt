package com.example.healthyfood.ui.recipes

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.TextView
import androidx.core.content.ContextCompat
import androidx.recyclerview.widget.RecyclerView
import com.bumptech.glide.Glide
import com.example.healthyfood.R
import com.example.healthyfood.data.RecipesRepository

class RecipesAdapter(
    private var recipes: MutableList<Recipe>,
    private val onItemClick: (Recipe) -> Unit,
    private val onFavoriteToggle: (id: Int, isFavorite: Boolean) -> Unit
) : RecyclerView.Adapter<RecipesAdapter.ViewHolder>() {

    class ViewHolder(itemView: View) : RecyclerView.ViewHolder(itemView) {
        val imageView: ImageView = itemView.findViewById(R.id.ivRecipeImage)
        val titleView: TextView = itemView.findViewById(R.id.tvRecipeTitle)
        val descView: TextView = itemView.findViewById(R.id.tvRecipeDesc)
        val btnFavorite: ImageButton = itemView.findViewById(R.id.btnFavorite)

        fun bind(recipe: Recipe) {
            titleView.text = recipe.title
            descView.text = recipe.description

            if (!recipe.imageUrl.isNullOrEmpty()) {
                Glide.with(itemView.context)
                    .load(recipe.imageUrl)
                    .placeholder(R.drawable.ic_placeholder)
                    .error(R.drawable.ic_placeholder)
                    .into(imageView)
            } else {
                imageView.setImageResource(recipe.imageRes)
            }

            if (recipe.isFavorite) {
                btnFavorite.setImageResource(R.drawable.star)
                btnFavorite.setColorFilter(
                    ContextCompat.getColor(itemView.context, R.color.orange)
                )
            } else {
                btnFavorite.setImageResource(R.drawable.star_border)
                btnFavorite.setColorFilter(
                    ContextCompat.getColor(itemView.context, android.R.color.darker_gray)
                )
            }
        }
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): ViewHolder {
        val itemView = LayoutInflater.from(parent.context)
            .inflate(R.layout.item_recipe, parent, false)
        return ViewHolder(itemView)
    }

    override fun onBindViewHolder(holder: ViewHolder, position: Int) {
        val recipe = recipes[position]
        holder.bind(recipe)

        holder.itemView.setOnClickListener {
            onItemClick(recipe)
        }

        holder.btnFavorite.setOnClickListener {
            val newValue = !recipe.isFavorite
            recipe.isFavorite = newValue
            notifyItemChanged(position)
            onFavoriteToggle(recipe.id, newValue)
            RecipesRepository.updateFavoriteCache(holder.itemView.context)
        }
    }

    override fun getItemCount(): Int = recipes.size

    fun updateRecipes(newRecipes: List<Recipe>) {
        recipes.clear()
        recipes.addAll(newRecipes)
        notifyDataSetChanged()
    }

    fun updateFavorite(id: Int, isFavorite: Boolean) {
        val index = recipes.indexOfFirst { it.id == id }
        if (index != -1) {
            recipes[index].isFavorite = isFavorite
            notifyItemChanged(index)
        }
    }
}