package com.example.healthyfood.ui.recipes

import android.os.Bundle
import android.view.LayoutInflater
import android.view.Menu
import android.view.MenuInflater
import android.view.MenuItem
import android.view.View
import android.view.ViewGroup
import android.widget.Toast
import androidx.core.view.MenuProvider
import androidx.fragment.app.Fragment
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ViewModelProvider
import androidx.navigation.fragment.findNavController
import androidx.recyclerview.widget.LinearLayoutManager
import com.example.healthyfood.R
import com.example.healthyfood.databinding.FragmentRecipesBinding

class RecipesFragment : Fragment() {

    private var _binding: FragmentRecipesBinding? = null
    private val binding get() = _binding!!
    private lateinit var viewModel: RecipesViewModel
    private lateinit var adapter: RecipesAdapter

    override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View {
        _binding = FragmentRecipesBinding.inflate(inflater, container, false)
        return binding.root
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)

        viewModel = ViewModelProvider(this)[RecipesViewModel::class.java]

        binding.rvRecipes.layoutManager = LinearLayoutManager(requireContext())
        adapter = RecipesAdapter(
            mutableListOf(),
            onItemClick = { recipe ->
                findNavController().navigate(R.id.nav_recipe_detail, Bundle().apply { putSerializable("recipe", recipe) })
            },
            onFavoriteToggle = { id, isFavorite -> viewModel.toggleFavorite(id, isFavorite) }
        )
        binding.rvRecipes.adapter = adapter

        viewModel.recipes.observe(viewLifecycleOwner) { adapter.updateRecipes(it) }

        viewModel.message.observe(viewLifecycleOwner) { msg ->
            msg?.let {
                Toast.makeText(requireContext(), it, Toast.LENGTH_SHORT).show()
                viewModel.clearMessage()
            }
        }

        viewModel.isLoading.observe(viewLifecycleOwner) { isLoading ->
            binding.progressBar.visibility = if (isLoading) View.VISIBLE else View.GONE
            binding.rvRecipes.visibility = if (isLoading) View.GONE else View.VISIBLE
        }

        requireActivity().addMenuProvider(object : MenuProvider {
            override fun onCreateMenu(menu: Menu, menuInflater: MenuInflater) {
                menuInflater.inflate(R.menu.menu_recipes, menu)
            }
            override fun onMenuItemSelected(menuItem: MenuItem): Boolean =
                if (menuItem.itemId == R.id.action_refresh) {
                    viewModel.forceRefresh(requireContext())
                    true
                } else false
        }, viewLifecycleOwner, Lifecycle.State.RESUMED)

        viewModel.loadRecipes()
    }

    override fun onDestroyView() {
        super.onDestroyView()
        _binding = null
    }
}